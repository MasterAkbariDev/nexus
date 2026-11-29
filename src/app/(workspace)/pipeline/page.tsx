import Link from 'next/link';
import { Plus, Search, X } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import {
  dealStage,
  optionalPage,
  textSearch,
} from '@/features/operations/contracts';
import { listPipeline, pipelinePageSize } from '@/features/operations/deals';
import { isOpenDeal } from '@/features/operations/deal-stages';
import { money, number, say } from '@/features/operations/i18n';
import { PipelineBoard } from '@/features/operations/pipeline-board';
import { Heading, Pager, type SearchParams } from '@/features/operations/views';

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
  const selected = dealStage.safeParse(params.stage);
  const { columns, largest, page } = await listPipeline(
    user.workspaceId,
    query,
    optionalPage.parse(params.page),
  );
  const firstMatch = columns.find((column) => column.rows.length > 0)?.stage;
  const initialStage = query
    ? (columns.find(
        (column) => column.stage === selected.data && column.rows.length > 0,
      )?.stage ??
      firstMatch ??
      'NEW')
    : (selected.data ?? (user.guest ? 'PROPOSAL' : 'NEW'));
  const editable = canEdit(user.role);

  const open = columns.filter(({ stage }) => isOpenDeal(stage));
  const openValue = open.reduce((sum, column) => sum + column.value, 0n);
  const openCount = open.reduce((sum, column) => sum + column.total, 0);
  const won = columns.find(({ stage }) => stage === 'WON');
  const lost = columns.find(({ stage }) => stage === 'LOST');
  const closedCount = (won?.total ?? 0) + (lost?.total ?? 0);
  const winRate = closedCount
    ? Math.round(((won?.total ?? 0) / closedCount) * 100)
    : 0;

  return (
    <div className="stack">
      <Heading
        title={say(language, 'Sales pipeline', 'خط فروش')}
        subtitle={say(
          language,
          'Review opportunities, advance deals, and track what closes.',
          'فرصت‌ها را مرور کنید، آن‌ها را پیش ببرید و نتایج را دنبال کنید.',
        )}
        action={
          editable && (
            <Link className="primary" href="/pipeline/new">
              <Plus size={17} aria-hidden="true" />
              {say(language, 'New opportunity', 'فرصت جدید')}
            </Link>
          )
        }
      />

      <section
        className="pipeline-ledger"
        aria-label={say(language, 'Pipeline totals', 'خلاصهٔ خط فروش')}
      >
        <div className="pipeline-ledger-lead">
          <small>{say(language, 'Open pipeline', 'ارزش فرصت‌های باز')}</small>
          <strong className="mono">{money(language, openValue)}</strong>
        </div>
        <div>
          <small>{say(language, 'Open deals', 'فرصت‌های باز')}</small>
          <strong className="mono">{number(language, openCount)}</strong>
        </div>
        <div>
          <small>{say(language, 'Closed won', 'فروش موفق')}</small>
          <strong className="mono">{money(language, won?.value ?? 0n)}</strong>
        </div>
        <div>
          <small>{say(language, 'Win rate', 'نرخ موفقیت')}</small>
          <strong className="mono">
            {closedCount ? number(language, winRate) + '%' : '—'}
          </strong>
        </div>
      </section>

      <PipelineBoard
        key={JSON.stringify([query, page, initialStage])}
        columns={columns}
        language={language}
        editable={editable}
        initialStage={initialStage}
      >
        <form
          className="deal-search"
          action="/pipeline"
          method="get"
          role="search"
        >
          <label>
            <Search size={16} aria-hidden="true" />
            <input
              name="q"
              type="search"
              aria-label={say(
                language,
                'Search opportunities',
                'جستجوی فرصت‌ها',
              )}
              placeholder={say(
                language,
                'Deal or customer',
                'نام فرصت یا مشتری',
              )}
              maxLength={100}
              defaultValue={query}
            />
          </label>
          {selected.success && (
            <input type="hidden" name="stage" value={selected.data} />
          )}
          <button className="outline">
            {say(language, 'Search', 'جستجو')}
          </button>
          {query && (
            <Link
              className="icon-button"
              href={
                selected.success
                  ? '/pipeline?stage=' + selected.data
                  : '/pipeline'
              }
              aria-label={say(language, 'Clear search', 'پاک کردن جستجو')}
            >
              <X size={17} aria-hidden="true" />
            </Link>
          )}
        </form>
      </PipelineBoard>
      <Pager
        language={language}
        page={page}
        total={largest}
        size={pipelinePageSize}
        path="/pipeline"
        filters={{ q: query, stage: selected.data }}
      />
    </div>
  );
}
