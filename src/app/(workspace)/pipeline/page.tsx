import Link from 'next/link';
import { Plus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { optionalPage, textSearch } from '@/features/operations/contracts';
import { listPipeline } from '@/features/operations/deals';
import { label, money, number, say } from '@/features/operations/i18n';
import {
  Empty,
  Heading,
  Pager,
  type SearchParams,
} from '@/features/operations/views';

export default async function Pipeline({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [user, { language }, params] = await Promise.all([
    requireUser(),
    preferences(),
    searchParams,
  ]);
  const query = textSearch.parse(params.q);
  const requested = optionalPage.parse(params.page);
  const first = await listPipeline(user.workspaceId, query, requested);
  const largest = Math.max(...first.map((column) => column.total));
  const page = Math.min(requested, Math.max(1, Math.ceil(largest / 12)));
  const columns =
    page === requested
      ? first
      : await listPipeline(user.workspaceId, query, page);
  return (
    <div className="stack">
      <Heading
        title={say(language, 'Sales pipeline', 'خط فروش')}
        subtitle={say(
          language,
          'Track opportunities by stage and estimated value.',
          'فرصت‌ها را بر اساس مرحله و ارزش برآوردی دنبال کنید.',
        )}
        action={
          canEdit(user.role) && (
            <Link className="primary" href="/pipeline/new">
              <Plus size={17} aria-hidden="true" />
              {say(language, 'New opportunity', 'فرصت جدید')}
            </Link>
          )
        }
      />
      <form className="filter-grid" action="/pipeline" method="get">
        <label className="field">
          {say(language, 'Search opportunities', 'جستجوی فرصت‌ها')}
          <input name="q" maxLength={100} defaultValue={query} />
        </label>
        <button className="outline">{say(language, 'Search', 'جستجو')}</button>
      </form>
      <div className="pipeline-grid">
        {columns.map(({ stage, rows, total, value }) => (
          <section className="pipeline-lane" data-stage={stage} key={stage}>
            <header>
              <h2>{label(language, stage)}</h2>
              <span>{number(language, total)}</span>
              <small>{money(language, value)}</small>
            </header>
            {rows.length ? (
              <ol>
                {rows.map((deal) => (
                  <li className="pipeline-card" key={deal.id}>
                    <Link className="text-link" href={'/pipeline/' + deal.id}>
                      {deal.title}
                    </Link>
                    <p>{deal.customerName}</p>
                    <strong>{money(language, deal.valueCents)}</strong>
                  </li>
                ))}
              </ol>
            ) : (
              <Empty>
                {say(language, 'No opportunities', 'فرصتی وجود ندارد')}
              </Empty>
            )}
          </section>
        ))}
      </div>
      <Pager
        language={language}
        page={page}
        total={largest}
        size={12}
        path="/pipeline"
        filters={{ q: query }}
      />
    </div>
  );
}
