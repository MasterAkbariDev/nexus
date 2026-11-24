import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../lib/db';
import { orderStatus } from './contracts';

const day = 86_400_000;
const isoDate = z.iso.date();
const dateWindow = z.object({
  from: isoDate.optional(),
  to: isoDate.optional(),
  status: orderStatus.optional().catch(undefined),
});

export function reportQuery(params: unknown, now = new Date()) {
  const fallback = {
    from: new Date(now.valueOf() - 29 * day).toISOString().slice(0, 10),
    to: now.toISOString().slice(0, 10),
  };
  const parsed = dateWindow.safeParse(params);
  const from = parsed.success
    ? (parsed.data.from ?? fallback.from)
    : fallback.from;
  const to = parsed.success ? (parsed.data.to ?? fallback.to) : fallback.to;
  const start = new Date(from + 'T00:00:00Z');
  const end = new Date(new Date(to + 'T00:00:00Z').valueOf() + day);
  const valid =
    parsed.success &&
    start < end &&
    end.valueOf() - start.valueOf() <= 366 * day;
  return valid
    ? { from, to, start, end, status: parsed.data.status, valid }
    : {
        ...fallback,
        start: new Date(fallback.from + 'T00:00:00Z'),
        end: new Date(new Date(fallback.to + 'T00:00:00Z').valueOf() + day),
        status: undefined,
        valid,
      };
}
export type ReportQuery = ReturnType<typeof reportQuery>;

const orderWhere = (
  workspaceId: string,
  period: ReportQuery,
): Prisma.OrderWhereInput => ({
  workspaceId,
  status: period.status,
  createdAt: { gte: period.start, lt: period.end },
});

export async function report(workspaceId: string, period: ReportQuery) {
  const range = { gte: period.start, lt: period.end };
  return db().$transaction(
    async (tx) => {
      const [
        stats,
        recent,
        revenue,
        customers,
        totalCustomers,
        orderSeries,
        revenueSeries,
      ] = await Promise.all([
        tx.order.groupBy({
          by: ['status'],
          where: orderWhere(workspaceId, period),
          _sum: { totalCents: true },
          _count: { _all: true },
        }),
        tx.order.findMany({
          where: orderWhere(workspaceId, period),
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 12,
        }),
        tx.order.aggregate({
          where: { workspaceId, status: 'FULFILLED', fulfilledAt: range },
          _sum: { totalCents: true },
        }),
        tx.customer.count({ where: { workspaceId, createdAt: range } }),
        tx.customer.count({ where: { workspaceId } }),
        tx.$queryRaw<{ date: string; count: number }[]>`
        SELECT to_char("createdAt", 'YYYY-MM-DD') AS date, count(*)::int AS count
        FROM "Order" WHERE "workspaceId" = ${workspaceId}::uuid AND "createdAt" >= ${period.start.toISOString()}::timestamp AND "createdAt" < ${period.end.toISOString()}::timestamp
        AND (${period.status ?? null}::text IS NULL OR "status"::text = ${period.status ?? null}::text)
        GROUP BY 1 ORDER BY 1
      `,
        tx.$queryRaw<{ date: string; value: bigint }[]>`
        SELECT to_char("fulfilledAt", 'YYYY-MM-DD') AS date, sum("totalCents")::bigint AS value
        FROM "Order" WHERE "workspaceId" = ${workspaceId}::uuid AND "status" = 'FULFILLED' AND "fulfilledAt" >= ${period.start.toISOString()}::timestamp AND "fulfilledAt" < ${period.end.toISOString()}::timestamp
        GROUP BY 1 ORDER BY 1
      `,
      ]);
      return {
        stats,
        recent,
        revenue: revenue._sum.totalCents ?? 0n,
        customers,
        totalCustomers,
        orderSeries,
        revenueSeries,
      };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export async function exportOrders(workspaceId: string, period: ReportQuery) {
  return db().order.findMany({
    where: orderWhere(workspaceId, period),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: 10001,
    select: {
      reference: true,
      customerName: true,
      totalCents: true,
      createdAt: true,
      status: true,
      fulfilledAt: true,
    },
  });
}

export function decimalAmount(cents: bigint) {
  return String(cents / 100n) + '.' + String(cents % 100n).padStart(2, '0');
}

export function csvCell(value: string) {
  const safe =
    /^[\s\uFEFF]*[=+\-@]/u.test(value) || /^[\t\r\n]/.test(value)
      ? "'" + value
      : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function toCsv(rows: Awaited<ReturnType<typeof exportOrders>>) {
  const header = [
    'Reference',
    'Customer',
    'Status',
    'Amount USD',
    'Created UTC',
    'Fulfilled UTC',
  ];
  return (
    '\uFEFF' +
    [
      header,
      ...rows.map((row) => [
        row.reference,
        row.customerName,
        row.status,
        decimalAmount(row.totalCents),
        row.createdAt.toISOString(),
        row.fulfilledAt?.toISOString() ?? '',
      ]),
    ]
      .map((row) => row.map(csvCell).join(','))
      .join('\r\n') +
    '\r\n'
  );
}
