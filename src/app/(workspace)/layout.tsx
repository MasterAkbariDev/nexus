import Link from 'next/link';
import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { requireUser, signOut } from '../../lib/auth';
import { db } from '../../lib/db';
import { preferences } from '../../lib/preferences';
import { say } from '@/features/operations/i18n';
import { WorkspaceNavigation } from './navigation';
import { PreferenceControls } from './preference-controls';

export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [user, { language, theme }] = await Promise.all([
    requireUser(),
    preferences(),
  ]);
  const workspaceName =
    user.workspaceName ??
    (await db().workspaceSettings.findUnique({ where: { id: 1 } }))?.name ??
    'Nexus';
  async function leave() {
    'use server';
    const actor = await requireUser();
    if (!actor.guest) await signOut({ redirectTo: '/login' });
  }

  return (
    <div className="workspace">
      <a className="skip-nav" href="#workspace-main">
        {say(language, 'Skip to content', 'رفتن به محتوا')}
      </a>
      <aside className="sidebar">
        <Link href="/" className="wordmark">
          <span className="brand-symbol" aria-hidden="true">
            N
          </span>{' '}
          Nexus
        </Link>
        <WorkspaceNavigation
          language={language}
          admin={!user.guest && user.role === 'ADMIN'}
        />
        <div className="sidebar-footer">
          <strong>{workspaceName}</strong>
          <span>
            {say(
              language,
              'Bilingual CRM · EN / FA',
              'سی‌آرام دوزبانه · فارسی / EN',
            )}
          </span>
        </div>
      </aside>
      <div className="content">
        <header className="topbar">
          <div className="workspace-identity">
            <Link
              href="/"
              className="brand-symbol phone-brand"
              aria-label="Nexus"
            >
              N
            </Link>
            <div>
              <small className={user.guest ? 'demo-pill' : undefined}>
                {user.guest && <i className="demo-dot" aria-hidden="true" />}
                {user.guest
                  ? say(language, 'Portfolio demo', 'نسخهٔ آزمایشی')
                  : say(language, 'Workspace', 'فضای کاری')}
              </small>
              <strong>{workspaceName}</strong>
            </div>
          </div>
          <div className="tools header-tools">
            <PreferenceControls language={language} theme={theme} />
            {!user.guest && (
              <>
                <span className="avatar" title={user.email ?? undefined}>
                  {user.name.slice(0, 2).toUpperCase()}
                </span>
                <form action={leave}>
                  <button
                    className="icon-button"
                    aria-label={say(language, 'Sign out', 'خروج')}
                  >
                    <LogOut size={17} aria-hidden="true" />
                  </button>
                </form>
              </>
            )}
          </div>
        </header>
        <main id="workspace-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
