'use server';

import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '../../generated/prisma/client';
import { currentUser } from '../../lib/auth';
import { db } from '../../lib/db';
import { privateWorkspaceEnabled } from '../../lib/workspace-config';
import { canEdit } from '../customers/service';
import { statuses } from '../customers/contracts';
import {
  acceptInvite,
  cancelInvite,
  changeAccount,
  changePassword,
  createInvite,
  setWorkspaceName,
  updateProfile,
} from './accounts';
import { audit } from './audit';
import {
  accountRole,
  dealForm,
  dealStage,
  inviteForm,
  nameField,
  noteForm,
  orderForm,
  orderStatus,
  passwordField,
  redeemForm,
  revision,
  uuid,
} from './contracts';
import { deleteDeal, moveDeal, saveDeal } from './deals';
import { deleteDraft, moveOrder, saveOrder } from './orders';
import type { DealMoveFeedback, Feedback } from './feedback';

function failure(error: unknown): Exclude<Feedback, { code: 'INVITE' }> {
  const code = error instanceof Error ? error.message : '';
  switch (code) {
    case 'FORBIDDEN':
    case 'INVALID':
    case 'MISSING':
    case 'CONFLICT':
    case 'DUPLICATE':
    case 'CREDENTIALS':
    case 'LAST_ADMIN':
    case 'DEMO_LIMIT':
      return { code };
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') return { code: 'DUPLICATE' };
    if (error.code === 'P2003' || error.code === 'P2034')
      return { code: 'CONFLICT' };
    if (error.code === 'P2025') return { code: 'MISSING' };
  }
  console.error(
    'Nexus operation failed:',
    error instanceof Error ? error.name : 'unknown',
  );
  return { code: 'ERROR' };
}

const idVersion = z.object({ id: uuid, version: revision });
const orderMove = idVersion.extend({
  previous: orderStatus,
  next: orderStatus,
});
const dealMove = idVersion.extend({ previous: dealStage, next: dealStage });
const objectFrom = (form: FormData) => Object.fromEntries(form);
const allowed = (actor: Awaited<ReturnType<typeof currentUser>>) =>
  actor && canEdit(actor.role);

export async function orderSave(
  id: string | undefined,
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  if (!actor || !allowed(actor)) return { code: 'FORBIDDEN' };
  const descriptions = form.getAll('description');
  const quantities = form.getAll('quantity');
  const prices = form.getAll('price');
  if (
    descriptions.length !== quantities.length ||
    quantities.length !== prices.length
  )
    return { code: 'INVALID' };
  const parsed = orderForm.safeParse({
    customerId: form.get('customerId'),
    lines: descriptions.map((description, index) => ({
      description,
      quantity: quantities[index],
      price: prices[index],
    })),
  });
  const current =
    id === undefined
      ? undefined
      : idVersion.safeParse({ id, version: form.get('version') ?? undefined });
  if (!parsed.success || current?.success === false) return { code: 'INVALID' };
  let order;
  try {
    order = await saveOrder(actor, parsed.data, current?.data);
  } catch (error) {
    return failure(error);
  }
  refresh();
  if (!id) redirect('/orders/' + order.id);
  return { code: 'SAVED' };
}

export async function orderMoveAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  if (!actor) return { code: 'FORBIDDEN' };
  const parsed = orderMove.safeParse(objectFrom(form));
  if (!parsed.success) return { code: 'INVALID' };
  try {
    const { id, version, previous, next } = parsed.data;
    await moveOrder(actor, id, version, previous, next);
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}

export async function orderDeleteAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = idVersion.safeParse(objectFrom(form));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    await deleteDraft(actor, parsed.data.id, parsed.data.version);
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect('/orders');
}

export async function dealSave(
  id: string | undefined,
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  if (!actor || !allowed(actor)) return { code: 'FORBIDDEN' };
  const parsed = dealForm.safeParse(objectFrom(form));
  const current =
    id === undefined
      ? undefined
      : idVersion.safeParse({ id, version: form.get('version') ?? undefined });
  if (!parsed.success || current?.success === false) return { code: 'INVALID' };
  let savedId;
  try {
    savedId = await saveDeal(actor, parsed.data, current?.data);
  } catch (error) {
    return failure(error);
  }
  refresh();
  if (!id) redirect('/pipeline/' + savedId);
  return { code: 'SAVED' };
}

export async function dealMoveAction(
  _last: Feedback,
  form: FormData,
): Promise<DealMoveFeedback> {
  const actor = await currentUser();
  const parsed = dealMove.safeParse(objectFrom(form));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    const { id, version, previous, next } = parsed.data;
    const moved = await moveDeal(actor, id, version, previous, next);
    refresh();
    return { code: 'SAVED', moved };
  } catch (error) {
    return failure(error);
  }
}

export async function dealDeleteAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = idVersion.safeParse(objectFrom(form));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    await deleteDeal(actor, parsed.data.id, parsed.data.version);
  } catch (error) {
    return failure(error);
  }
  refresh();
  redirect('/pipeline');
}

export async function addNoteAction(
  customerId: string,
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  if (!actor || !allowed(actor)) return { code: 'FORBIDDEN' };
  const body = noteForm.safeParse(form.get('body'));
  if (!body.success || !uuid.safeParse(customerId).success)
    return { code: 'INVALID' };
  try {
    await db().$transaction(async (tx) => {
      const customer = await tx.customer.findUnique({
        where: { id: customerId, workspaceId: actor.workspaceId },
        select: { name: true },
      });
      if (!customer) throw new Error('MISSING');
      await tx.customerNote.create({
        data: { customerId, authorName: actor.name, body: body.data },
      });
      await audit(
        tx,
        actor,
        'CUSTOMER',
        'NOTE_ADDED',
        customerId,
        customer.name,
        customerId,
      );
    });
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}

export async function bulkStatusAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  if (!actor || !allowed(actor)) return { code: 'FORBIDDEN' };
  const parsed = z
    .object({ ids: z.array(uuid).min(1).max(8), status: z.enum(statuses) })
    .safeParse({
      ids: form.getAll('selected'),
      status: form.get('status'),
    });
  if (!parsed.success) return { code: 'INVALID' };
  const ids = [...new Set(parsed.data.ids)];
  try {
    await db().$transaction(async (tx) => {
      const where = { id: { in: ids }, workspaceId: actor.workspaceId };
      const customers = await tx.customer.findMany({
        where,
        select: { id: true, name: true, status: true },
      });
      if (customers.length !== ids.length) throw new Error('CONFLICT');
      for (const customer of customers) {
        if (customer.status === parsed.data.status) continue;
        const update = await tx.customer.updateMany({
          where: {
            id: customer.id,
            workspaceId: actor.workspaceId,
            status: customer.status,
          },
          data: { status: parsed.data.status },
        });
        if (!update.count) throw new Error('CONFLICT');
        await audit(
          tx,
          actor,
          'CUSTOMER',
          'UPDATED',
          customer.id,
          customer.name,
          customer.id,
          parsed.data.status,
        );
      }
    });
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}

export async function inviteAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = inviteForm.safeParse(objectFrom(form));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    const token = await createInvite(
      actor,
      parsed.data.email,
      parsed.data.role,
    );
    refresh();
    return { code: 'INVITE', path: '/accept-invitation?token=' + token };
  } catch (error) {
    return failure(error);
  }
}

export async function cancelInviteAction(id: string): Promise<Feedback> {
  const actor = await currentUser();
  if (!actor) return { code: 'FORBIDDEN' };
  if (!uuid.safeParse(id).success) return { code: 'INVALID' };
  try {
    await cancelInvite(actor, id);
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}

export async function acceptAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  if (!privateWorkspaceEnabled()) return { code: 'FORBIDDEN' };
  const parsed = redeemForm.safeParse(objectFrom(form));
  if (!parsed.success) return { code: 'INVALID' };
  try {
    await acceptInvite(
      parsed.data.token,
      parsed.data.name,
      parsed.data.password,
    );
  } catch (error) {
    return failure(error);
  }
  redirect('/login?welcome=1');
}

export async function accountAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = idVersion
    .extend({ role: accountRole, active: z.enum(['true', 'false']) })
    .safeParse(objectFrom(form));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    const { id, version, role, active } = parsed.data;
    await changeAccount(actor, id, version, role, active === 'true');
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}

export async function profileAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = nameField.safeParse(form.get('name'));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    await updateProfile(actor, parsed.data);
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}

export async function passwordAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = z
    .object({ current: z.string().min(1).max(256), password: passwordField })
    .safeParse(objectFrom(form));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    await changePassword(actor, parsed.data.current, parsed.data.password);
  } catch (error) {
    return failure(error);
  }
  redirect('/login?passwordUpdated=1');
}

export async function workspaceAction(
  _last: Feedback,
  form: FormData,
): Promise<Feedback> {
  const actor = await currentUser();
  const parsed = nameField.safeParse(form.get('name'));
  if (!actor) return { code: 'FORBIDDEN' };
  if (!parsed.success) return { code: 'INVALID' };
  try {
    await setWorkspaceName(actor, parsed.data);
    refresh();
    return { code: 'SAVED' };
  } catch (error) {
    return failure(error);
  }
}
