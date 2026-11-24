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

export async function listPipeline(
  workspaceId: string,
  q: string,
  page: number,
) {
  const filter = q
    ? {
        OR: [
          { title: { contains: q, mode: 'insensitive' as const } },
          { customerName: { contains: q, mode: 'insensitive' as const } },
        ],
      }
    : {};
  return db().$transaction(
    async (tx) =>
      Promise.all(
        dealStages.map(async (stage) => {
          const where = { workspaceId, stage, ...filter };
          const [summary, rows] = await Promise.all([
            tx.deal.aggregate({
              where,
              _count: true,
              _sum: { valueCents: true },
            }),
            tx.deal.findMany({
              where,
              orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
              skip: (page - 1) * 12,
              take: 12,
            }),
          ]);
          return {
            stage,
            rows,
            total: summary._count,
            value: summary._sum.valueCents ?? 0n,
          };
        }),
      ),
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
  await db().$transaction(async (tx) => {
    const changed = await tx.deal.updateMany({
      where: { id, workspaceId: actor.workspaceId, version, stage: previous },
      data: { stage: next, version: { increment: 1 } },
    });
    if (!changed.count) throw new Error('CONFLICT');
    const deal = await tx.deal.findUniqueOrThrow({
      where: { id, workspaceId: actor.workspaceId },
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
