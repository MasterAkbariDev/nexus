import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { history } from '@/features/operations/activity';
import {
  eventKind,
  eventKinds,
  optionalPage,
} from '@/features/operations/contracts';
import { label, say } from '@/features/operations/i18n';
import {
  Heading,
  History,
  Pager,
  type SearchParams,
} from '@/features/operations/views';

export default async function Activity({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [actor, { language }, params] = await Promise.all([
    requireUser(),
    preferences(),
    searchParams,
  ]);
  const kinds = eventKinds.filter(
    (kind) => actor.role === 'ADMIN' || kind !== 'ACCOUNT',
  );
  const selected = eventKind.safeParse(params.kind);
  const kind =
    selected.success && kinds.includes(selected.data)
      ? selected.data
      : undefined;
  const result = await history(actor, kind, optionalPage.parse(params.page));
  return (
    <div className="stack">
      <Heading
        title={say(language, 'Activity', 'فعالیت‌ها')}
        subtitle={say(
          language,
          'Review changes across the workspace.',
          'تغییرات فضای کاری را مرور کنید.',
        )}
      />
      <div className="panel toolbar-panel">
        <form method="get" action="/activity" className="filter-grid">
          <label className="field">
            {say(language, 'Event type', 'نوع رویداد')}
            <select name="kind" defaultValue={kind ?? ''}>
              <option value="">
                {say(language, 'All events', 'همه رویدادها')}
              </option>
              {kinds.map((item) => (
                <option key={item} value={item}>
                  {label(language, item)}
                </option>
              ))}
            </select>
          </label>
          <button className="outline">
            {say(language, 'Apply filters', 'اعمال فیلترها')}
          </button>
        </form>
      </div>
      <section className="panel">
        <History language={language} rows={result.rows} />
      </section>
      <Pager
        language={language}
        page={result.page}
        size={15}
        total={result.total}
        path="/activity"
        filters={{ kind }}
      />
    </div>
  );
}
