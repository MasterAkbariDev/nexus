import { expect, test } from 'vitest';
import {
  customerSchema,
  querySchema,
} from '../../src/features/customers/contracts';
import { hashPassword, verifyPassword } from '../../src/lib/password';

test('normalizes customer email and rejects invalid input', () => {
  expect(
    customerSchema.parse({
      name: ' Sam ',
      email: ' Sam@Example.test ',
      company: 'Co',
      status: 'ACTIVE',
    }).email,
  ).toBe('sam@example.test');
  expect(customerSchema.safeParse({ email: 'invalid' }).success).toBe(false);
  expect(querySchema.parse({ page: '-2', sort: 'invalid' })).toMatchObject({
    page: 1,
    sort: 'asc',
  });
});

test('uses distinct salted hashes and rejects an incorrect password', async () => {
  const result = await hashPassword('a-demo-password');
  expect(result).not.toBe(await hashPassword('a-demo-password'));
  await expect(verifyPassword('a-demo-password', result)).resolves.toBe(true);
  await expect(verifyPassword('wrong', result)).resolves.toBe(false);
});
