import { randomUUID } from 'node:crypto';
import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../lib/db';
import type { DemoSession } from '../../lib/demo-session';

const maxWorkspaces = 500;
const guestFields = {
  id: true,
  name: true,
  displayName: true,
  language: true,
  theme: true,
  expiresAt: true,
} as const;

const customers = [
  ['Avery Brooks', 'Riverside', 'PROSPECT'],
  ['Daniel Kim', 'Crestview', 'ACTIVE'],
  ['Ethan Park', 'Solidway', 'PROSPECT'],
  ['Isabelle Nguyen', 'Vector Labs', 'ACTIVE'],
  ['Marcus Reed', 'Northpoint', 'ACTIVE'],
  ['Noah Bennett', 'Everpeak', 'INACTIVE'],
  ['Olivia Carter', 'Brightlane', 'ACTIVE'],
  ['Priya Shah', 'Lumen Health', 'INACTIVE'],
] as const;

const orders = [
  ['Discovery workshop', 'FULFILLED', 89000n, 2, 6],
  ['Workspace onboarding', 'CONFIRMED', 120000n, 1, 2],
  ['Service renewal', 'FULFILLED', 81000n, 3, 13],
  ['Implementation review', 'DRAFT', 65000n, 2, 1],
  ['Design audit', 'CANCELLED', 46000n, 1, 16],
  ['Quarterly planning', 'FULFILLED', 96000n, 2, 20],
] as const;

const opportunities = [
  ['Support retainer', 'NEW', 180000n],
  ['Spring outreach', 'QUALIFIED', 360000n],
  ['Training rollout', 'PROPOSAL', 450000n],
  ['Service renewal', 'WON', 240000n],
  ['Single-site pilot', 'LOST', 90000n],
] as const;

async function seedWorkspace(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  now: Date,
) {
  const sample = customers.map(([name, company, status], index) => ({
    id: randomUUID(),
    workspaceId,
    name,
    company,
    status,
    email: name.toLowerCase().replace(' ', '.') + '@example.test',
    createdAt: new Date(now.valueOf() - index * 3 * 86_400_000),
  }));
  await tx.customer.createMany({ data: sample });
  for (const [
    index,
    [description, status, unitCents, quantity, daysAgo],
  ] of orders.entries()) {
    const customer = sample[index];
    const createdAt = new Date(now.valueOf() - daysAgo * 86_400_000);
    const suffix = workspaceId.replaceAll('-', '').slice(0, 10).toUpperCase();
    const reference = 'NX-' + suffix + '-' + String(index + 1).padStart(2, '0');
    const order = await tx.order.create({
      data: {
        workspaceId,
        reference,
        customerId: customer.id,
        customerName: customer.name,
        status,
        createdAt,
        totalCents: unitCents * BigInt(quantity),
        fulfilledAt:
          status === 'FULFILLED'
            ? new Date(createdAt.valueOf() + 86_400_000)
            : null,
        lines: { create: { description, quantity, unitCents, position: 0 } },
      },
    });
    await tx.activityEvent.create({
      data: {
        workspaceId,
        kind: 'ORDER',
        action: 'CREATED',
        entityId: order.id,
        actorName: 'Nexus',
        label: reference,
        customerId: customer.id,
        createdAt,
        detail: status,
      },
    });
  }
  await tx.deal.createMany({
    data: opportunities.map(([title, stage, valueCents], index) => ({
      workspaceId,
      title,
      stage,
      valueCents,
      customerId: sample[index].id,
      customerName: sample[index].name,
    })),
  });
}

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
      await seedWorkspace(tx, id, now);
      return workspace;
    },
    { timeout: 10000 },
  );
}
