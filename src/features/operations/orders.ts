import { z } from 'zod';
import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../lib/db';
import { canEdit } from '../customers/service';
import { audit, type Actor } from './audit';
import {
  optionalPage,
  orderStatus,
  orderTransitions,
  parseCents,
  textSearch,
  uuid,
  type OrderInput,
  type OrderStatus,
} from './contracts';

export const orderQuery = z.object({
  q: textSearch,
  customer: uuid.optional().catch(undefined),
  status: orderStatus.optional().catch(undefined),
  sort: z.enum(['recent', 'oldest', 'total']).catch('recent'),
  page: optionalPage,
});
export const orderPageSize = 10;

export async function listOrders(
  workspaceId: string,
  query: z.infer<typeof orderQuery>,
) {
  const where: Prisma.OrderWhereInput = {
    workspaceId,
    status: query.status,
    customerId: query.customer,
    OR: query.q
      ? [
          { reference: { contains: query.q, mode: 'insensitive' } },
          { customerName: { contains: query.q, mode: 'insensitive' } },
        ]
      : undefined,
  };
  const orderBy: Prisma.OrderOrderByWithRelationInput[] =
    query.sort === 'total'
      ? [{ totalCents: 'desc' }, { id: 'desc' }]
      : [
          { createdAt: query.sort === 'oldest' ? 'asc' : 'desc' },
          { id: 'desc' },
        ];
  return db().$transaction(
    async (tx) => {
      const total = await tx.order.count({ where });
      const page = Math.min(
        query.page,
        Math.max(1, Math.ceil(total / orderPageSize)),
      );
      const rows = await tx.order.findMany({
        where,
        orderBy,
        skip: (page - 1) * orderPageSize,
        take: orderPageSize,
      });
      return { rows, page, total };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export async function orderById(workspaceId: string, id: string) {
  return db().order.findUnique({
    where: { id, workspaceId },
    include: {
      lines: { orderBy: { position: 'asc' } },
    },
  });
}

export async function customerOptions(workspaceId: string) {
  return db().customer.findMany({
    where: { workspaceId },
    select: { id: true, name: true, company: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
}

export async function saveOrder(
  actor: Actor,
  input: OrderInput,
  existing?: { id: string; version: number },
) {
  if (!canEdit(actor.role)) throw new Error('FORBIDDEN');
  const lines = input.lines.map((line, position) => ({
    description: line.description,
    quantity: line.quantity,
    unitCents: parseCents(line.price),
    position,
  }));
  const totalCents = lines.reduce(
    (sum, line) => sum + BigInt(line.quantity) * line.unitCents,
    0n,
  );
  return db().$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { id: input.customerId, workspaceId: actor.workspaceId },
      select: { id: true, name: true },
    });
    if (!customer) throw new Error('MISSING');
    const data = {
      workspaceId: actor.workspaceId,
      customerId: customer.id,
      customerName: customer.name,
      totalCents,
    };
    if (existing) {
      const change = await tx.order.updateMany({
        where: {
          id: existing.id,
          workspaceId: actor.workspaceId,
          version: existing.version,
          status: 'DRAFT',
        },
        data: { ...data, version: { increment: 1 } },
      });
      if (change.count !== 1) throw new Error('CONFLICT');
      await tx.orderLine.deleteMany({ where: { orderId: existing.id } });
      await tx.orderLine.createMany({
        data: lines.map((line) => ({ ...line, orderId: existing.id })),
      });
      const order = await tx.order.findUniqueOrThrow({
        where: { id: existing.id, workspaceId: actor.workspaceId },
      });
      await audit(
        tx,
        actor,
        'ORDER',
        'UPDATED',
        order.id,
        order.reference,
        customer.id,
      );
      return order;
    }
    const reference =
      'NX-' +
      crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase();
    const order = await tx.order.create({
      data: { ...data, reference, lines: { create: lines } },
    });
    await audit(
      tx,
      actor,
      'ORDER',
      'CREATED',
      order.id,
      order.reference,
      customer.id,
    );
    return order;
  });
}

export async function moveOrder(
  actor: Actor,
  id: string,
  version: number,
  previous: OrderStatus,
  next: OrderStatus,
) {
  if (!canEdit(actor.role)) throw new Error('FORBIDDEN');
  if (!orderTransitions[previous].includes(next)) throw new Error('INVALID');
  await db().$transaction(async (tx) => {
    const changed = await tx.order.updateMany({
      where: { id, workspaceId: actor.workspaceId, version, status: previous },
      data: {
        status: next,
        version: { increment: 1 },
        fulfilledAt: next === 'FULFILLED' ? new Date() : undefined,
      },
    });
    if (changed.count !== 1) throw new Error('CONFLICT');
    const { reference, customerId } = await tx.order.findUniqueOrThrow({
      where: { id, workspaceId: actor.workspaceId },
    });
    await audit(
      tx,
      actor,
      'ORDER',
      'MOVED',
      id,
      reference,
      customerId ?? undefined,
      next,
    );
  });
}

export async function deleteDraft(actor: Actor, id: string, version: number) {
  if (actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  await db().$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id, workspaceId: actor.workspaceId },
    });
    const deleted = await tx.order.deleteMany({
      where: { id, workspaceId: actor.workspaceId, version, status: 'DRAFT' },
    });
    if (!order || deleted.count !== 1) throw new Error('CONFLICT');
    await audit(
      tx,
      actor,
      'ORDER',
      'DELETED',
      id,
      order.reference,
      order.customerId ?? undefined,
    );
  });
}
