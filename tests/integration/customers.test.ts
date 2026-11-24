import 'dotenv/config';
import { afterAll, expect, test } from 'vitest';
import { db } from '../../src/lib/db';
import { LOCAL_WORKSPACE_ID } from '../../src/lib/workspace-config';
import type { Actor } from '../../src/features/operations/audit';
import {
  listCustomers,
  removeCustomer,
  saveCustomer,
} from '../../src/features/customers/service';

afterAll(() => db().$disconnect());

test('enforces role permissions and persists a customer through CRUD', async () => {
  const actor: Actor = {
    id: crypto.randomUUID(),
    name: 'Integration user',
    role: 'ADMIN',
    workspaceId: LOCAL_WORKSPACE_ID,
    guest: false,
  };
  const email = 'integration-' + crypto.randomUUID() + '@example.test';
  const input = {
    name: 'Integration customer',
    email,
    company: 'Demo',
    status: 'ACTIVE',
  } as const;
  expect(() => saveCustomer({ ...actor, role: 'VIEWER' }, input)).toThrow(
    'FORBIDDEN',
  );
  const customer = await saveCustomer({ ...actor, role: 'EDITOR' }, input);
  try {
    const result = await listCustomers(actor.workspaceId, {
      q: email,
      status: 'ACTIVE',
      sort: 'asc',
      page: 1,
    });
    expect(result.rows[0]?.id).toBe(customer.id);
    expect(() =>
      removeCustomer({ ...actor, role: 'EDITOR' }, customer.id),
    ).toThrow('FORBIDDEN');
    await saveCustomer(actor, { ...input, status: 'INACTIVE' }, customer.id);
    expect(
      await db().customer.findUnique({ where: { id: customer.id } }),
    ).toMatchObject({ status: 'INACTIVE' });
    await removeCustomer(actor, customer.id);
    expect(
      await db().customer.findUnique({ where: { id: customer.id } }),
    ).toBeNull();
  } finally {
    await db().activityEvent.deleteMany({ where: { actorId: actor.id } });
    await db().customer.deleteMany({ where: { id: customer.id } });
  }
});
