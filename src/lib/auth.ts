import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import { z } from 'zod';
import { db } from './db';
import { verifyPassword } from './password';
import { cache } from 'react';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { demoWorkspace } from '../features/demo/workspace';
import { DEMO_COOKIE, readDemoSession } from './demo-session';
import {
  LOCAL_WORKSPACE_ID,
  privateWorkspaceEnabled,
} from './workspace-config';

declare module 'next-auth' {
  interface Session {
    revision?: number;
  }

  interface User {
    revision?: number;
  }
}

const credentialSchema = z.object({
  email: z.email().transform((email) => email.toLowerCase()),
  password: z.string().min(1).max(256),
});
const dummyPassword = '00000000000000000000000000000000:' + '0'.repeat(128);

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: 'jwt', maxAge: 8 * 3600 },
  pages: { signIn: '/login' },
  providers: [
    Credentials({
      credentials: { email: {}, password: { type: 'password' } },
      async authorize(input) {
        if (!privateWorkspaceEnabled()) return null;
        const result = credentialSchema.safeParse(input);
        if (!result.success) return null;
        const user = await db().user.findUnique({
          where: { email: result.data.email },
        });
        const valid = await verifyPassword(
          result.data.password,
          user?.passwordHash ?? dummyPassword,
        );
        if (!valid || !user?.active) return null;
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          revision: user.revision,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.revision = user.revision;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      session.revision =
        typeof token.revision === 'number' ? token.revision : 0;
      return session;
    },
  },
});

export const currentUser = cache(async () => {
  if (!privateWorkspaceEnabled()) {
    const token = (await cookies()).get(DEMO_COOKIE)?.value;
    const session = readDemoSession(token);
    const workspace = session ? await demoWorkspace(session) : null;
    if (!workspace) return null;
    return {
      id: workspace.id,
      workspaceId: workspace.id,
      name: workspace.displayName,
      workspaceName: workspace.name,
      email: null,
      role: 'ADMIN' as const,
      guest: true as const,
      language: workspace.language,
      theme: workspace.theme,
    };
  }

  const session = await auth();
  if (!session?.user?.id) return null;
  const user = await db().user.findUnique({
    where: {
      id: session.user.id,
      active: true,
      revision: session.revision ?? 0,
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      language: true,
      theme: true,
    },
  });
  return (
    user && {
      ...user,
      workspaceId: LOCAL_WORKSPACE_ID,
      workspaceName: null,
      guest: false as const,
    }
  );
});

export async function requireUser() {
  const user = await currentUser();
  if (!user) {
    if (privateWorkspaceEnabled()) redirect('/login');
    notFound();
  }
  return user;
}
