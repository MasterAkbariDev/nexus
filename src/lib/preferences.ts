import { cookies } from 'next/headers';
import { currentUser } from './auth';

export async function preferences() {
  const [user, jar] = await Promise.all([currentUser(), cookies()]);
  return {
    language:
      (user?.language ?? jar.get('nexus-language')?.value) === 'fa'
        ? ('fa' as const)
        : ('en' as const),
    theme:
      (user?.theme ?? jar.get('nexus-theme')?.value) === 'dark'
        ? ('dark' as const)
        : ('light' as const),
  };
}
