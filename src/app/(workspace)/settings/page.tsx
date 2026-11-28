import { Shield, SlidersHorizontal, User } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { preferences } from '@/lib/preferences';
import { setPreference } from '@/app/preference-actions';
import {
  passwordAction,
  profileAction,
  workspaceAction,
} from '@/features/operations/actions';
import { MutationForm } from '@/features/operations/controls';
import { label, say } from '@/features/operations/i18n';
import { Heading } from '@/features/operations/views';

export default async function Settings() {
  const [user, { language, theme }] = await Promise.all([
    requireUser(),
    preferences(),
  ]);
  const workspaceName =
    user.workspaceName ??
    (await db().workspaceSettings.findUnique({ where: { id: 1 } }))?.name ??
    'Nexus';
  return (
    <div className="stack">
      <Heading title={say(language, 'Settings', 'تنظیمات')} />
      <div className="split">
        <section className="panel stack">
          <h2 className="section-heading-icon">
            <User size={17} aria-hidden="true" />
            {say(language, 'Profile', 'نمایه')}
          </h2>
          <p>
            {user.guest ? (
              say(language, 'Guest workspace', 'فضای کاری مهمان')
            ) : (
              <>
                <bdi>{user.email}</bdi> · {label(language, user.role)}
              </>
            )}
          </p>
          <MutationForm
            key={user.name}
            action={profileAction}
            language={language}
          >
            <label className="field">
              {say(language, 'Display name', 'نام نمایشی')}
              <input
                name="name"
                defaultValue={user.name}
                minLength={2}
                maxLength={100}
                required
              />
            </label>
            <button className="primary">
              {say(language, 'Save profile', 'ذخیره نمایه')}
            </button>
          </MutationForm>
        </section>
        <section className="panel stack">
          <h2 className="section-heading-icon">
            <SlidersHorizontal size={17} aria-hidden="true" />
            {say(language, 'Preferences', 'ترجیحات')}
          </h2>
          <form action={setPreference} className="filter-grid">
            <input type="hidden" name="name" value="language" />
            <label className="field">
              {say(language, 'Language', 'زبان')}
              <select name="value" defaultValue={language}>
                <option value="en">English</option>
                <option value="fa">فارسی</option>
              </select>
            </label>
            <button className="outline">
              {say(language, 'Save language', 'ذخیره زبان')}
            </button>
          </form>
          <form action={setPreference} className="filter-grid">
            <input type="hidden" name="name" value="theme" />
            <label className="field">
              {say(language, 'Theme', 'پوسته')}
              <select name="value" defaultValue={theme}>
                <option value="light">{say(language, 'Light', 'روشن')}</option>
                <option value="dark">{say(language, 'Dark', 'تیره')}</option>
              </select>
            </label>
            <button className="outline">
              {say(language, 'Save theme', 'ذخیره پوسته')}
            </button>
          </form>
        </section>
        {!user.guest && (
          <section className="panel stack">
            <h2 className="section-heading-icon">
              <Shield size={17} aria-hidden="true" />
              {say(language, 'Change password', 'تغییر رمز عبور')}
            </h2>
            <MutationForm action={passwordAction} language={language}>
              <label className="field">
                {say(language, 'Current password', 'رمز عبور فعلی')}
                <input
                  name="current"
                  type="password"
                  autoComplete="current-password"
                  maxLength={256}
                  required
                />
              </label>
              <label className="field">
                {say(language, 'New password', 'رمز عبور جدید')}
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
                {say(language, 'Update password', 'به‌روزرسانی رمز عبور')}
              </button>
            </MutationForm>
          </section>
        )}
        {user.role === 'ADMIN' && (
          <section className="panel stack">
            <h2>{say(language, 'Workspace settings', 'تنظیمات فضای کاری')}</h2>
            <MutationForm
              key={workspaceName}
              action={workspaceAction}
              language={language}
            >
              <label className="field">
                {say(language, 'Workspace name', 'نام فضای کاری')}
                <input
                  name="name"
                  defaultValue={workspaceName}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>
              <button className="primary">
                {say(language, 'Save workspace', 'ذخیره فضای کاری')}
              </button>
            </MutationForm>
            {user.guest && (
              <p className="muted">
                {say(
                  language,
                  'This workspace starts with sample data and expires after seven days.',
                  'این فضای کاری با داده‌های نمونه شروع می‌شود و پس از هفت روز منقضی می‌شود.',
                )}
              </p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
