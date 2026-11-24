import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { administration } from '@/features/operations/accounts';
import {
  accountAction,
  cancelInviteAction,
  inviteAction,
} from '@/features/operations/actions';
import {
  optionalPage,
  roles,
  textSearch,
} from '@/features/operations/contracts';
import { ConfirmButton, MutationForm } from '@/features/operations/controls';
import { date, label, say } from '@/features/operations/i18n';
import {
  Badge,
  Empty,
  Heading,
  Pager,
  type SearchParams,
} from '@/features/operations/views';

export default async function Users({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [actor, { language }, params] = await Promise.all([
    requireUser(),
    preferences(),
    searchParams,
  ]);
  if (actor.guest || actor.role !== 'ADMIN') notFound();
  const q = textSearch.parse(params.q);
  const result = await administration(
    actor,
    q,
    optionalPage.parse(params.page),
  );
  const roleOptions = roles.map((role) => (
    <option key={role} value={role}>
      {label(language, role)}
    </option>
  ));
  return (
    <div className="stack">
      <Heading
        title={say(language, 'Users', 'کاربران')}
        subtitle={say(
          language,
          'Manage access and issue time-limited invitations.',
          'دسترسی را مدیریت و دعوت‌نامهٔ زمان‌دار صادر کنید.',
        )}
      />
      <div className="split">
        <section className="panel stack">
          <h2>{say(language, 'Invite a user', 'دعوت کاربر')}</h2>
          <MutationForm language={language} action={inviteAction}>
            <label className="field">
              {say(language, 'Email', 'ایمیل')}
              <input name="email" type="email" maxLength={254} required />
            </label>
            <label className="field">
              {say(language, 'Role', 'نقش')}
              <select name="role" defaultValue="VIEWER">
                {roleOptions}
              </select>
            </label>
            <button className="primary">
              {say(language, 'Create invitation', 'ایجاد دعوت‌نامه')}
            </button>
          </MutationForm>
        </section>
        <section className="panel stack">
          <h2>
            {say(language, 'Pending invitations', 'دعوت‌نامه‌های در انتظار')}
          </h2>
          {result.invites.length === 0 && (
            <Empty>
              {say(
                language,
                'No pending invitations.',
                'دعوت‌نامه‌ای در انتظار نیست.',
              )}
            </Empty>
          )}
          <ul className="record-list">
            {result.invites.map((entry) => (
              <li key={entry.id}>
                <div>
                  <bdi>{entry.email}</bdi>
                  <p>
                    {label(language, entry.role)} ·{' '}
                    {date(language, entry.expiresAt)}
                  </p>
                </div>
                <ConfirmButton
                  language={language}
                  title={say(language, 'Revoke invitation', 'لغو دعوت‌نامه')}
                  description={say(
                    language,
                    'This invitation link will stop working.',
                    'این پیوند دعوت دیگر معتبر نخواهد بود.',
                  )}
                  id={entry.id}
                  action={cancelInviteAction.bind(null, entry.id)}
                />
              </li>
            ))}
          </ul>
        </section>
      </div>
      <form method="get" action="/users" className="filter-grid">
        <label className="field">
          {say(language, 'Search accounts', 'جستجوی کاربران')}
          <input name="q" defaultValue={q} maxLength={100} />
        </label>
        <button className="outline">{say(language, 'Search', 'جستجو')}</button>
      </form>
      <section className="panel stack">
        <h2>{say(language, 'User accounts', 'حساب‌های کاربری')}</h2>
        {result.users.length === 0 && (
          <Empty>
            {say(
              language,
              'No users match this search.',
              'کاربری مطابق جستجو یافت نشد.',
            )}
          </Empty>
        )}
        <ul className="record-list">
          {result.users.map((user) => (
            <li className="account-row" key={user.id}>
              <div>
                <strong>{user.name}</strong>
                <p>
                  <bdi>{user.email}</bdi> · {label(language, user.role)}
                </p>
              </div>
              <Badge
                language={language}
                value={user.active ? 'ACTIVE' : 'INACTIVE'}
              />
              {user.id !== actor.id ? (
                <MutationForm
                  key={user.revision}
                  action={accountAction}
                  language={language}
                  className="inline-mutation"
                >
                  <input name="id" type="hidden" value={user.id} />
                  <input name="version" type="hidden" value={user.revision} />
                  <label className="field">
                    {say(language, 'Role', 'نقش')}
                    <select name="role" defaultValue={user.role}>
                      {roleOptions}
                    </select>
                  </label>
                  <label className="field">
                    {say(language, 'Access', 'دسترسی')}
                    <select name="active" defaultValue={String(user.active)}>
                      <option value="true">
                        {say(language, 'Active', 'فعال')}
                      </option>
                      <option value="false">
                        {say(language, 'Revoked', 'لغوشده')}
                      </option>
                    </select>
                  </label>
                  <button className="outline">
                    {say(language, 'Save access', 'ذخیره دسترسی')}
                  </button>
                </MutationForm>
              ) : (
                <small>{say(language, 'Your account', 'حساب شما')}</small>
              )}
            </li>
          ))}
        </ul>
      </section>
      <Pager
        language={language}
        page={result.page}
        size={12}
        total={result.count}
        path="/users"
        filters={{ q }}
      />
    </div>
  );
}
