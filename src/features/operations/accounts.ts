import { createHash, randomBytes } from 'node:crypto';
import { db } from '../../lib/db';
import {
  LOCAL_WORKSPACE_ID,
  privateWorkspaceEnabled,
} from '../../lib/workspace-config';
import { hashPassword, verifyPassword } from '../../lib/password';
import { audit, type Actor } from './audit';
import type { Role } from '../../generated/prisma/enums';

const selectAccount = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  revision: true,
} as const;
const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export async function administration(actor: Actor, q: string, page: number) {
  if (actor.guest || actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  const where = q
    ? {
        OR: [
          { name: { contains: q, mode: 'insensitive' as const } },
          { email: { contains: q, mode: 'insensitive' as const } },
        ],
      }
    : {};
  return db().$transaction(
    async (tx) => {
      const count = await tx.user.count({ where });
      const actual = Math.min(page, Math.max(1, Math.ceil(count / 12)));
      const [users, invites] = await Promise.all([
        tx.user.findMany({
          where,
          select: selectAccount,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          skip: (actual - 1) * 12,
          take: 12,
        }),
        tx.invitation.findMany({
          where: { expiresAt: { gt: new Date() }, acceptedAt: null },
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          select: { id: true, email: true, role: true, expiresAt: true },
          take: 30,
        }),
      ]);
      return { users, invites, count, page: actual };
    },
    { isolationLevel: 'RepeatableRead' },
  );
}

export async function createInvite(actor: Actor, email: string, role: Role) {
  if (actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  if (actor.guest) throw new Error('FORBIDDEN');
  const token = randomBytes(32).toString('hex');
  const values = {
    role,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + 24 * 3600_000),
    createdBy: actor.id,
    acceptedAt: null,
  };
  await db().$transaction(async (tx) => {
    if (await tx.user.findUnique({ where: { email } }))
      throw new Error('DUPLICATE');
    const invite = await tx.invitation.upsert({
      where: { email },
      create: { ...values, email },
      update: values,
    });
    await audit(tx, actor, 'ACCOUNT', 'INVITED', invite.id, email);
  });
  return token;
}

export async function cancelInvite(actor: Actor, id: string) {
  if (actor.guest) throw new Error('FORBIDDEN');
  if (actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  await db().$transaction(async (tx) => {
    const invite = await tx.invitation.findUnique({
      where: { id },
      select: { email: true },
    });
    const result = await tx.invitation.deleteMany({
      where: { id, acceptedAt: null },
    });
    if (!invite || !result.count) throw new Error('CONFLICT');
    await audit(tx, actor, 'ACCOUNT', 'REVOKED', id, invite.email);
  });
}

export async function validInvite(token: string) {
  if (!privateWorkspaceEnabled()) return null;
  return db().invitation.findFirst({
    where: {
      tokenHash: hashToken(token),
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
    select: { email: true, role: true },
  });
}

export async function acceptInvite(
  token: string,
  name: string,
  password: string,
) {
  if (!privateWorkspaceEnabled()) throw new Error('FORBIDDEN');
  const tokenHash = hashToken(token);
  const passwordHash = await hashPassword(password);
  return db().$transaction(async (tx) => {
    const invite = await tx.invitation.findUnique({ where: { tokenHash } });
    const now = new Date();
    if (!invite || invite.acceptedAt || invite.expiresAt <= now)
      throw new Error('MISSING');
    const used = await tx.invitation.updateMany({
      where: {
        id: invite.id,
        tokenHash,
        acceptedAt: null,
        expiresAt: { gt: now },
      },
      data: { acceptedAt: now },
    });
    if (!used.count) throw new Error('CONFLICT');
    const user = await tx.user.create({
      data: { name, email: invite.email, role: invite.role, passwordHash },
      select: selectAccount,
    });
    await audit(
      tx,
      { ...user, workspaceId: LOCAL_WORKSPACE_ID, guest: false },
      'ACCOUNT',
      'JOINED',
      user.id,
      user.name,
    );
    return user;
  });
}

export async function changeAccount(
  actor: Actor,
  id: string,
  expected: number,
  role: Role,
  active: boolean,
) {
  if (actor.guest || actor.role !== 'ADMIN' || actor.id === id)
    throw new Error('FORBIDDEN');
  await db().$transaction(async (tx) => {
    // Lock administrator edits across concurrent requests before checking live roles.
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(429013)::text`;
    const [admin, target] = await Promise.all([
      tx.user.findUnique({
        where: { id: actor.id },
        select: { role: true, active: true },
      }),
      tx.user.findUnique({ where: { id }, select: selectAccount }),
    ]);
    if (!admin?.active || admin.role !== 'ADMIN') throw new Error('FORBIDDEN');
    if (!target || target.revision !== expected) throw new Error('CONFLICT');
    if (target.role === role && target.active === active) return;
    if (
      target.active &&
      target.role === 'ADMIN' &&
      (!active || role !== 'ADMIN')
    ) {
      const count = await tx.user.count({
        where: { active: true, role: 'ADMIN' },
      });
      if (count < 2) throw new Error('LAST_ADMIN');
    }
    const updated = await tx.user.updateMany({
      where: { id, revision: expected },
      data: { role, active, revision: { increment: 1 } },
    });
    if (!updated.count) throw new Error('CONFLICT');
    await audit(tx, actor, 'ACCOUNT', 'UPDATED', id, target.name);
  });
}

export async function updateProfile(actor: Actor, name: string) {
  await db().$transaction(async (tx) => {
    if (actor.guest) {
      await tx.workspace.update({
        where: { id: actor.workspaceId },
        data: { displayName: name },
      });
      await audit(tx, actor, 'WORKSPACE', 'UPDATED', actor.workspaceId, name);
      return;
    }
    const user = await tx.user.update({
      where: { id: actor.id, active: true },
      data: { name },
    });
    await audit(tx, actor, 'ACCOUNT', 'UPDATED', user.id, name);
  });
}

export async function changePassword(
  actor: Actor,
  current: string,
  password: string,
) {
  if (actor.guest) throw new Error('FORBIDDEN');
  const user = await db().user.findUnique({
    where: { id: actor.id, active: true },
  });
  if (!user || !(await verifyPassword(current, user.passwordHash)))
    throw new Error('CREDENTIALS');
  const passwordHash = await hashPassword(password);
  await db().$transaction(async (tx) => {
    const result = await tx.user.updateMany({
      where: { id: actor.id, active: true, revision: user.revision },
      data: { passwordHash, revision: { increment: 1 } },
    });
    if (!result.count) throw new Error('CONFLICT');
    await audit(tx, actor, 'ACCOUNT', 'UPDATED', actor.id, actor.name);
  });
}

export async function setWorkspaceName(actor: Actor, name: string) {
  if (actor.role !== 'ADMIN') throw new Error('FORBIDDEN');
  await db().$transaction(async (tx) => {
    if (actor.guest) {
      await tx.workspace.update({
        where: { id: actor.workspaceId },
        data: { name },
      });
    } else {
      const admin = await tx.user.findUnique({
        where: { id: actor.id, active: true, role: 'ADMIN' },
      });
      if (!admin) throw new Error('FORBIDDEN');
      await tx.workspaceSettings.upsert({
        where: { id: 1 },
        create: { id: 1, name },
        update: { name },
      });
    }
    await audit(tx, actor, 'WORKSPACE', 'UPDATED', actor.workspaceId, name);
  });
}
