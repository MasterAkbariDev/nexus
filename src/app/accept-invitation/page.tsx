import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { privateWorkspaceEnabled } from '@/lib/workspace-config';
import Link from 'next/link';
import { preferences } from '@/lib/preferences';
import { validInvite } from '@/features/operations/accounts';
import { acceptAction } from '@/features/operations/actions';
import { MutationForm } from '@/features/operations/controls';
import { label, say } from '@/features/operations/i18n';

export const metadata: Metadata = {
  referrer: 'no-referrer',
  robots: { index: false, follow: false },
};
export default async function Invitation({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  if (!privateWorkspaceEnabled()) notFound();
  const [{ token }, { language }] = await Promise.all([
    searchParams,
    preferences(),
  ]);
  const invite =
    token && /^[a-f0-9]{64}$/.test(token) ? await validInvite(token) : null;
  return (
    <main className="auth-page">
      <section className="auth-card">
        <strong className="wordmark">Nexus</strong>
        <h1>{say(language, 'Accept invitation', 'پذیرش دعوت')}</h1>
        {invite ? (
          <>
            <p>
              <bdi>{invite.email}</bdi> · {label(language, invite.role)}
            </p>
            <MutationForm action={acceptAction} language={language}>
              <input type="hidden" name="token" value={token} />
              <label className="field">
                {say(language, 'Display name', 'نام نمایشی')}
                <input
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>
              <label className="field">
                {say(language, 'Password', 'رمز عبور')}
                <input
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  minLength={12}
                  maxLength={256}
                  required
                />
              </label>
              <button className="primary">
                {say(language, 'Activate account', 'فعال‌سازی حساب')}
              </button>
            </MutationForm>
          </>
        ) : (
          <p role="alert">
            {say(
              language,
              'This invitation has expired or has already been used.',
              'این دعوت‌نامه منقضی شده یا قبلاً استفاده شده است.',
            )}
          </p>
        )}
        <Link className="text-link" href="/login">
          {say(language, 'Go to sign in', 'رفتن به ورود')}
        </Link>
      </section>
    </main>
  );
}
