import type { Prisma } from '../../generated/prisma/client';
import type { EventKind } from './contracts';

export type Actor = {
  id: string;
  name: string;
  workspaceId: string;
  guest: boolean;
  role: 'ADMIN' | 'EDITOR' | 'VIEWER';
};

export async function audit(
  tx: Prisma.TransactionClient,
  actor: Actor,
  kind: EventKind,
  action: string,
  entityId: string,
  label: string,
  customerId?: string,
  detail?: string,
) {
  if (actor.guest) {
    const allowance = await tx.workspace.updateMany({
      where: {
        id: actor.workspaceId,
        mutationCount: { lt: 300 },
        expiresAt: { gt: new Date() },
      },
      data: { mutationCount: { increment: 1 } },
    });
    if (!allowance.count) throw new Error('DEMO_LIMIT');
  }
  return tx.activityEvent.create({
    data: {
      workspaceId: actor.workspaceId,
      actorId: actor.id,
      actorName: actor.name,
      kind,
      action,
      entityId,
      label,
      customerId,
      detail,
    },
  });
}
