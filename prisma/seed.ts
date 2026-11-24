import 'dotenv/config';
import { db } from '../src/lib/db';
import { hashPassword } from '../src/lib/password';
import { LOCAL_WORKSPACE_ID } from '../src/lib/workspace-config';
import type { CustomerStatus, Role } from '../src/generated/prisma/enums';

async function seed() {
  const password = process.env.NEXUS_SEED_PASSWORD;
  if (!password || password.length < 12)
    throw new Error('Set NEXUS_SEED_PASSWORD to at least 12 characters.');
  const passwordHash = await hashPassword(password);
  const accounts: { name: string; role: Role }[] = [
    { name: 'Admin', role: 'ADMIN' },
    { name: 'Editor', role: 'EDITOR' },
    { name: 'Viewer', role: 'VIEWER' },
  ];
  for (const { name, role } of accounts) {
    const email = name.toLowerCase() + '@example.test';
    await db().user.upsert({
      where: { email },
      update: { passwordHash, role, active: true, revision: { increment: 1 } },
      create: { email, name, role, passwordHash },
    });
  }
  const customers: { name: string; company: string; status: CustomerStatus }[] =
    [
      { name: 'Olivia Carter', company: 'Brightlane', status: 'ACTIVE' },
      { name: 'Marcus Reed', company: 'Northpoint', status: 'ACTIVE' },
      { name: 'Avery Brooks', company: 'Riverside', status: 'PROSPECT' },
      { name: 'Daniel Kim', company: 'Crestview', status: 'ACTIVE' },
      { name: 'Priya Shah', company: 'Lumen Health', status: 'INACTIVE' },
      { name: 'Ethan Park', company: 'Solidway', status: 'PROSPECT' },
      { name: 'Isabelle Nguyen', company: 'Vector Labs', status: 'ACTIVE' },
      { name: 'Noah Bennett', company: 'Everpeak', status: 'INACTIVE' },
    ];
  for (const customer of customers) {
    const email =
      customer.name.toLowerCase().replace(' ', '.') + '@example.test';
    await db().customer.upsert({
      where: { workspaceId_email: { workspaceId: LOCAL_WORKSPACE_ID, email } },
      update: {},
      create: { ...customer, email },
    });
  }
  const customersWithIds = await db().customer.findMany({
    where: {
      workspaceId: LOCAL_WORKSPACE_ID,
      email: {
        in: customers.map(
          ({ name }) => name.toLowerCase().replace(' ', '.') + '@example.test',
        ),
      },
    },
    orderBy: { name: 'asc' },
  });
  const demoOrders = [
    ['Discovery workshop', 'FULFILLED', 89000n, 2, 6],
    ['Workspace onboarding', 'CONFIRMED', 120000n, 1, 2],
    ['Service renewal', 'FULFILLED', 81000n, 3, 13],
    ['Implementation review', 'DRAFT', 65000n, 2, 1],
    ['Design audit', 'CANCELLED', 46000n, 1, 16],
    ['Quarterly planning', 'FULFILLED', 96000n, 2, 20],
  ] as const;
  for (const [index, item] of demoOrders.entries()) {
    const [description, status, unitCents, quantity, ago] = item;
    const customer = customersWithIds[index];
    const reference = 'NX-DEMO-' + String(index + 1).padStart(4, '0');
    const createdAt = new Date(Date.now() - ago * 86_400_000);
    await db().$transaction(async (tx) => {
      if (await tx.order.findUnique({ where: { reference } })) return;
      const order = await tx.order.create({
        data: {
          reference,
          customerId: customer.id,
          customerName: customer.name,
          status,
          totalCents: unitCents * BigInt(quantity),
          createdAt,
          fulfilledAt:
            status === 'FULFILLED'
              ? new Date(createdAt.valueOf() + 86_400_000)
              : null,
          lines: { create: { description, quantity, unitCents, position: 0 } },
        },
      });
      await tx.activityEvent.create({
        data: {
          kind: 'ORDER',
          action: 'CREATED',
          actorName: 'Demo seed',
          entityId: order.id,
          label: reference,
          customerId: customer.id,
          createdAt,
          detail: status,
        },
      });
    });
  }
  const demoDeals = [
    ['Support retainer', 'NEW', 180000n],
    ['Spring outreach', 'QUALIFIED', 360000n],
    ['Training rollout', 'PROPOSAL', 450000n],
    ['Service renewal', 'WON', 240000n],
    ['Single-site pilot', 'LOST', 90000n],
  ] as const;
  for (const [index, item] of demoDeals.entries()) {
    const [title, stage, valueCents] = item;
    const customer = customersWithIds[index];
    const id = '0f344b29-b664-4ce2-9b71-27c1b7991e0' + index;
    await db().deal.upsert({
      where: { id },
      update: {},
      create: {
        id,
        title,
        stage,
        valueCents,
        customerId: customer.id,
        customerName: customer.name,
      },
    });
  }
}

seed()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db().$disconnect());
