'use server';

import { refresh } from 'next/cache';
import { currentUser } from '../../lib/auth';
import { Prisma } from '../../generated/prisma/client';
import { canEdit, removeCustomer, saveCustomer } from './service';
import { customerId, customerSchema } from './contracts';

export type CustomerActionResult =
  'ok' | 'forbidden' | 'invalid' | 'duplicate' | 'missing' | 'limit' | 'error';

export async function updateCustomer(
  input: unknown,
  id?: string,
): Promise<CustomerActionResult> {
  const user = await currentUser();
  if (!user || !canEdit(user.role)) return 'forbidden';
  const parsed = customerSchema.safeParse(input);
  if (
    !parsed.success ||
    (id !== undefined && !customerId.safeParse(id).success)
  )
    return 'invalid';
  try {
    await saveCustomer(user, parsed.data, id);
    refresh();
    return 'ok';
  } catch (error) {
    if (error instanceof Error && error.message === 'DEMO_LIMIT')
      return 'limit';
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') return 'duplicate';
      if (error.code === 'P2025') return 'missing';
    }
    console.error('Nexus could not save a customer.');
    return 'error';
  }
}

export async function deleteCustomer(
  id: string,
): Promise<CustomerActionResult> {
  const user = await currentUser();
  if (user?.role !== 'ADMIN') return 'forbidden';
  if (!customerId.safeParse(id).success) return 'invalid';
  try {
    await removeCustomer(user, id);
    refresh();
    return 'ok';
  } catch (error) {
    if (error instanceof Error && error.message === 'DEMO_LIMIT')
      return 'limit';
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    )
      return 'missing';
    console.error('Nexus could not delete a customer.');
    return 'error';
  }
}
