import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../lib/db';
import type { Actor } from './audit';
import type { EventKind } from './contracts';

export async function history(
  actor: Actor,
  kind: EventKind | undefined,
  page: number,
  customerId?: string,
) {
  const where: Prisma.ActivityEventWhereInput = {
    workspaceId: actor.workspaceId,
    kind,
    customerId,
    AND: actor.role === 'ADMIN' ? undefined : [{ kind: { not: 'ACCOUNT' } }],
  };
  return db().$transaction(
    async (tx) => {
      const total = await tx.activityEvent.count({ where });
      const current = Math.min(page, Math.max(1, Math.ceil(total / 15)));
      const rows = await tx.activityEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (current - 1) * 15,
        take: 15,
      });
      return { rows, total, page: current };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}
