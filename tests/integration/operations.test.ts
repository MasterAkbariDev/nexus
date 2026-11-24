import 'dotenv/config';
import { afterAll, afterEach, expect, test, vi } from 'vitest';
import { db } from '../../src/lib/db';
import { LOCAL_WORKSPACE_ID } from '../../src/lib/workspace-config';
import { hashPassword } from '../../src/lib/password';
import {
  acceptInvite,
  changeAccount,
  createInvite,
  validInvite,
} from '../../src/features/operations/accounts';
import { history } from '../../src/features/operations/activity';
import type { Actor } from '../../src/features/operations/audit';
import { moveDeal, saveDeal } from '../../src/features/operations/deals';
import {
  deleteDraft,
  moveOrder,
  orderById,
  saveOrder,
} from '../../src/features/operations/orders';
import {
  exportOrders,
  reportQuery,
  toCsv,
} from '../../src/features/operations/reports';

afterAll(() => db().$disconnect());
afterEach(() => vi.unstubAllEnvs());

const actor: Actor = {
  id: crypto.randomUUID(),
  name: 'Synthetic editor',
  role: 'EDITOR',
  guest: false,
  workspaceId: LOCAL_WORKSPACE_ID,
};
const admin = { ...actor, role: 'ADMIN' as const };
const viewer = { ...actor, role: 'VIEWER' as const };

test('commits order totals and audit together, detects stale edits, and preserves history on customer removal', async () => {
  const email = crypto.randomUUID() + '@example.test';
  const customer = await db().customer.create({
    data: {
      name: '=Synthetic customer',
      email,
      company: 'Fixture',
      status: 'ACTIVE',
    },
  });
  try {
    const input = {
      customerId: customer.id,
      lines: [
        { description: 'Research', quantity: 3, price: '12.50' },
        { description: 'Review', quantity: 1, price: '4.75' },
      ],
    };
    await expect(saveOrder(viewer, input)).rejects.toThrow('FORBIDDEN');
    const order = await saveOrder(actor, input);
    expect(order.totalCents).toBe(4225n);
    const draft = await saveOrder(
      actor,
      {
        ...input,
        lines: [{ description: 'New item', quantity: 3, price: '15' }],
      },
      { id: order.id, version: order.version },
    );
    expect(await orderById(actor.workspaceId, order.id)).toMatchObject({
      totalCents: 4500n,
      lines: [{ description: 'New item' }],
    });
    await expect(
      moveOrder(actor, order.id, order.version, 'DRAFT', 'CONFIRMED'),
    ).rejects.toThrow('CONFLICT');
    await moveOrder(actor, draft.id, draft.version, 'DRAFT', 'CONFIRMED');
    await moveOrder(
      actor,
      draft.id,
      draft.version + 1,
      'CONFIRMED',
      'FULFILLED',
    );
    await expect(
      deleteDraft(admin, draft.id, draft.version + 2),
    ).rejects.toThrow('CONFLICT');
    const period = reportQuery({});
    const exported = (await exportOrders(actor.workspaceId, period)).filter(
      (row) => row.reference === order.reference,
    );
    expect(exported).toHaveLength(1);
    expect(toCsv(exported)).toContain('"\'=Synthetic customer"');
    expect(
      (await history(actor, 'ORDER', 1, customer.id)).rows.map(
        (event) => event.action,
      ),
    ).toEqual(['MOVED', 'MOVED', 'UPDATED', 'CREATED']);
    await db().customer.delete({ where: { id: customer.id } });
    expect(await orderById(actor.workspaceId, order.id)).toMatchObject({
      customerId: null,
      customerName: '=Synthetic customer',
      status: 'FULFILLED',
    });
    await db().order.delete({ where: { id: order.id } });
  } finally {
    await db().order.deleteMany({ where: { customerId: customer.id } });
    await db().activityEvent.deleteMany({ where: { customerId: customer.id } });
    await db().customer.deleteMany({ where: { id: customer.id } });
  }
});

test('checks pipeline progression and prevents conflicting moves', async () => {
  const customer = await db().customer.create({
    data: {
      name: 'Pipeline customer',
      email: crypto.randomUUID() + '@example.test',
      company: 'Fixture',
      status: 'PROSPECT',
    },
  });
  try {
    const id = await saveDeal(actor, {
      customerId: customer.id,
      title: 'Fixture deal',
      value: '1500.00',
    });
    await expect(moveDeal(actor, id, 0, 'NEW', 'WON')).rejects.toThrow(
      'INVALID',
    );
    const results = await Promise.allSettled([
      moveDeal(actor, id, 0, 'NEW', 'QUALIFIED'),
      moveDeal(actor, id, 0, 'NEW', 'LOST'),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected'),
    ).toHaveLength(1);
    expect((await history(actor, 'DEAL', 1, customer.id)).rows).toHaveLength(2);
  } finally {
    await db().deal.deleteMany({ where: { customerId: customer.id } });
    await db().activityEvent.deleteMany({ where: { customerId: customer.id } });
    await db().customer.delete({ where: { id: customer.id } });
  }
});

test('invitations are single-use and access changes advance the session revision', async () => {
  vi.stubEnv('NEXUS_PRIVATE_MODE', '1');
  const adminAccount = await db().user.create({
    data: {
      email: crypto.randomUUID() + '@example.test',
      name: 'Synthetic admin',
      passwordHash: await hashPassword('test-only-admin-password'),
      role: 'ADMIN',
    },
  });
  const email = crypto.randomUUID() + '@example.test';
  const administrator = {
    ...admin,
    id: adminAccount.id,
    name: adminAccount.name,
  };
  try {
    await expect(createInvite(viewer, email, 'VIEWER')).rejects.toThrow(
      'FORBIDDEN',
    );
    const token = await createInvite(administrator, email, 'VIEWER');
    expect(await validInvite(token)).toMatchObject({ email, role: 'VIEWER' });
    const results = await Promise.allSettled([
      acceptInvite(token, 'Invited viewer', 'test-invitation-password'),
      acceptInvite(token, 'Other viewer', 'test-invitation-password'),
    ]);
    const accepted = results.filter((result) => result.status === 'fulfilled');
    expect(accepted).toHaveLength(1);
    expect(await validInvite(token)).toBeNull();
    const invited = await db().user.findUniqueOrThrow({ where: { email } });
    await changeAccount(administrator, invited.id, 0, 'EDITOR', false);
    expect(
      await db().user.findUnique({ where: { id: invited.id } }),
    ).toMatchObject({ active: false, role: 'EDITOR', revision: 1 });
    await expect(
      changeAccount(administrator, invited.id, 0, 'VIEWER', true),
    ).rejects.toThrow('CONFLICT');
    expect((await history(viewer, 'ACCOUNT', 1)).rows).toHaveLength(0);
    await db().activityEvent.deleteMany({ where: { actorId: invited.id } });
  } finally {
    await db().activityEvent.deleteMany({
      where: { actorId: adminAccount.id },
    });
    await db().invitation.deleteMany({ where: { email } });
    await db().user.deleteMany({
      where: { email: { in: [email, adminAccount.email] } },
    });
  }
});
