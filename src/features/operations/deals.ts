import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../lib/db';
import { canEdit } from '../customers/service';
import { audit, type Actor } from './audit';
import {
  dealStages,
  dealTransitions,
  parseCents,
  type DealInput,
  type DealStage,
} from './contracts';

export const pipelinePageSize = 12;

async function pipelineColumns(
  tx: Prisma.TransactionClient,
  where: Prisma.DealWhereInput,
) {
  const groups = await tx.deal.groupBy({
    by: ['stage'],
    where,
    _count: { _all: true },
    _sum: { valueCents: true },
  });
  return dealStages.map((stage) => {
    const group = groups.find((entry) => entry.stage === stage);
    return {
      stage,
      total: group?._count._all ?? 0,
      value: group?._sum.valueCents ?? 0n,
    };
  });
}

export function pipelineSummary(workspaceId: string) {
  return pipelineColumns(db(), { workspaceId });
}

export async function listPipeline(
  workspaceId: string,
  query: string,
  requestedPage: number,
) {
  const where: Prisma.DealWhereInput = {
    workspaceId,
    OR: query
      ? [
          { title: { contains: query, mode: 'insensitive' } },
          { customerName: { contains: query, mode: 'insensitive' } },
        ]
      : undefined,
  };

  return db().$transaction(
    async (tx) => {
      const summaries = await pipelineColumns(tx, where);
      const largest = Math.max(...summaries.map(({ total }) => total));
      const page = Math.min(
        requestedPage,
        Math.max(1, Math.ceil(largest / pipelinePageSize)),
      );
      const skip = (page - 1) * pipelinePageSize;
      const columns = await Promise.all(
        summaries.map(async (summary) => ({
          ...summary,
          rows:
            summary.total > skip
              ? await tx.deal.findMany({
                  where: { ...where, stage: summary.stage },
                  orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
                  skip,
                  take: pipelinePageSize,
                  select: {
                    id: true,
                    title: true,
                    customerName: true,
                    valueCents: true,
                    version: true,
                  },
                })
              : [],
        })),
      );
      return { columns, largest, page };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export async function saveDeal(
  actor: Actor,
  input: DealInput,
  existing?: { id: string; version: number },
) {
  if (!canEdit(actor.role)) throw new Error('FORBIDDEN');
  return db().$transaction(async (tx) => {
    const customer = await tx.customer.findUnique({
      where: { id: input.customerId, workspaceId: actor.workspaceId },
      select: { id: true, name: true },
    });
    if (!customer) throw new Error('MISSING');
    const data = {
      workspaceId: actor.workspaceId,
      title: input.title,
      customerId: customer.id,
      customerName: customer.name,
      valueCents: parseCents(input.value),
    };
    if (existing) {
      const changed = await tx.deal.updateMany({
        where: {
          id: existing.id,
          workspaceId: actor.workspaceId,
          version: existing.version,
          stage: { notIn: ['WON', 'LOST'] },
        },
        data: { ...data, version: { increment: 1 } },
      });
      if (!changed.count) throw new Error('CONFLICT');
      await audit(
        tx,
        actor,
        'DEAL',
        'UPDATED',
        existing.id,
        input.title,
        customer.id,
      );
      return existing.id;
    }
    const deal = await tx.deal.create({ data });
    await audit(tx, actor, 'DEAL', 'CREATED', deal.id, deal.title, customer.id);
    return deal.id;
  });
}

export async function moveDeal(
  actor: Actor,
  id: string,
  version: number,
  previous: DealStage,
  next: DealStage,
) {
  if (!canEdit(actor.role)) throw new Error('FORBIDDEN');
  if (!dealTransitions[previous].includes(next)) throw new Error('INVALID');
  return db().$transaction(async (tx) => {
    const changed = await tx.deal.updateMany({
      where: { id, workspaceId: actor.workspaceId, version, stage: previous },
      data: { stage: next, version: { increment: 1 } },
    });
    if (!changed.count) throw new Error('CONFLICT');
    const deal = await tx.deal.findUniqueOrThrow({
      where: { id, workspaceId: actor.workspaceId },
      select: { title: true, customerId: true },
    });
    await audit(
      tx,
      actor,
      'DEAL',
      'MOVED',
      id,
      deal.title,
      deal.customerId ?? undefined,
      next,
    );
    return { id, title: deal.title, stage: next };
  });
}

export async function deleteDeal(actor: Actor, id: string, version: number) {
  if (actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  await db().$transaction(async (tx) => {
    const deal = await tx.deal.findUnique({
      where: { id, workspaceId: actor.workspaceId },
    });
    const deleted = await tx.deal.deleteMany({
      where: { id, workspaceId: actor.workspaceId, version, stage: 'NEW' },
    });
    if (!deal || !deleted.count) throw new Error('CONFLICT');
    await audit(
      tx,
      actor,
      'DEAL',
      'DELETED',
      id,
      deal.title,
      deal.customerId ?? undefined,
    );
  });
}
