'use server';

import { cookies } from 'next/headers';
import { refresh } from 'next/cache';
import { currentUser } from '../lib/auth';
import { db } from '../lib/db';

export async function setPreference(form: FormData) {
  const name = form.get('name');
  const value = form.get('value');
  if (!(
    (name === 'language' && (value === 'en' || value === 'fa')) ||
    (name === 'theme' && (value === 'dark' || value === 'light'))
  ))
    return;

  const actor = await currentUser();
  if (actor && actor[name] !== value) {
    if (actor.guest) {
      await db().workspace.update({
        where: { id: actor.workspaceId, expiresAt: { gt: new Date() } },
        data: { [name]: value },
      });
    } else {
      await db().user.update({
        where: { id: actor.id, active: true },
        data: { [name]: value },
      });
    }
  }
  (await cookies()).set('nexus-' + name, value, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 31536000,
  });
  refresh();
}
