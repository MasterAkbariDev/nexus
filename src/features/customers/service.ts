import type { Role } from '../../generated/prisma/enums';
import type { Prisma } from '../../generated/prisma/client';
import { db } from '../../lib/db';
import type { CustomerInput, CustomerQuery } from './contracts';
import { audit, type Actor } from '../operations/audit';

export const pageSize = 8;

export function canEdit(role: Role) {
  return role === 'ADMIN' || role === 'EDITOR';
}

export async function listCustomers(
  workspaceId: string,
  { q, status, sort, page }: CustomerQuery,
) {
  const where: Prisma.CustomerWhereInput = {
    workspaceId,
    status,
    OR: q
      ? [
          { name: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          { company: { contains: q, mode: 'insensitive' } },
        ]
      : undefined,
  };
  return db().$transaction(
    async (transaction) => {
      const total = await transaction.customer.count({ where });
      const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(total / pageSize)),
      );
      const rows = await transaction.customer.findMany({
        where,
        orderBy: [{ name: sort }, { id: 'asc' }],
        skip: (currentPage - 1) * pageSize,
        take: pageSize,
      });
      return { rows, total, page: currentPage };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export function saveCustomer(actor: Actor, input: CustomerInput, id?: string) {
  if (!canEdit(actor.role)) throw new Error('FORBIDDEN');
  return db().$transaction(async (tx) => {
    const customer = id
      ? await tx.customer.update({
          where: { id, workspaceId: actor.workspaceId },
          data: input,
        })
      : await tx.customer.create({
          data: { ...input, workspaceId: actor.workspaceId },
        });
    await audit(
      tx,
      actor,
      'CUSTOMER',
      id ? 'UPDATED' : 'CREATED',
      customer.id,
      customer.name,
      customer.id,
    );
    return customer;
  });
}

export function removeCustomer(actor: Actor, id: string) {
  if (actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  return db().$transaction(async (tx) => {
    const customer = await tx.customer.delete({
      where: { id, workspaceId: actor.workspaceId },
    });
    await audit(tx, actor, 'CUSTOMER', 'DELETED', id, customer.name, id);
    return customer;
  });
}
