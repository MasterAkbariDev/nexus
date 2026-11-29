import { db } from '../../lib/db';
import type { DemoSession } from '../../lib/demo-session';
import { seedSampleWorkspace } from './sample-workspace';

const maxWorkspaces = 500;
const guestFields = {
  id: true,
  name: true,
  displayName: true,
  language: true,
  theme: true,
  expiresAt: true,
} as const;

export async function demoWorkspace({ id, expires }: DemoSession) {
  const now = new Date();
  const current = await db().workspace.findUnique({
    where: { id },
    select: guestFields,
  });
  if (current?.expiresAt && current.expiresAt > now) return current;
  const expiresAt = new Date(expires * 1000);
  if (expiresAt <= now) return null;

  return db().$transaction(
    async (tx) => {
      // Serialize the quota check and initialization of new demo workspaces.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(429014)::text`;
      const existing = await tx.workspace.findUnique({
        where: { id },
        select: guestFields,
      });
      if (existing?.expiresAt && existing.expiresAt > now) return existing;

      const expired = await tx.workspace.findMany({
        where: { expiresAt: { lte: now } },
        select: { id: true },
        take: 20,
        orderBy: { expiresAt: 'asc' },
      });
      if (expired.length)
        await tx.workspace.deleteMany({
          where: { id: { in: expired.map((room) => room.id) } },
        });
      const count = await tx.workspace.count({
        where: { expiresAt: { not: null } },
      });
      if (count >= maxWorkspaces)
        throw new Error('The demo is currently at capacity.');
      const workspace = await tx.workspace.create({
        data: { id, expiresAt, name: 'Nexus Demo' },
        select: guestFields,
      });
      await seedSampleWorkspace(tx, id, now);
      return workspace;
    },
    { timeout: 10000 },
  );
}
