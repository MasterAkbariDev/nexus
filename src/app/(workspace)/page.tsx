import Link from 'next/link';
import {
  ArrowUpRight,
  CircleDollarSign,
  ArrowRight,
  Plus,
  ShoppingBag,
  UserPlus,
  UsersRound,
} from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { history } from '@/features/operations/activity';
import { isOpenDeal } from '@/features/operations/deal-stages';
import { pipelineSummary } from '@/features/operations/deals';
import { label, money, number, say } from '@/features/operations/i18n';
import { OrderTable } from '@/features/operations/order-view';
import { Trend } from '@/features/operations/report-view';
import { report, reportQuery } from '@/features/operations/reports';
import {
  Heading,
  History,
  type SearchParams,
} from '@/features/operations/views';
import { OverviewRange } from './overview-range';

export default async function Overview({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [actor, { language }, params] = await Promise.all([
    requireUser(),
    preferences(),
    searchParams,
  ]);
  const today = new Date();
  const period = reportQuery({ from: params.from, to: params.to }, today);
  const [data, recentActivity, pipelineColumns] = await Promise.all([
    report(actor.workspaceId, period),
    history(actor, undefined, 1),
    pipelineSummary(actor.workspaceId),
  ]);

  const orderCount = data.stats.reduce(
    (total, row) => total + row._count._all,
    0,
  );
  const pipelineTotalValue = pipelineColumns.reduce(
    (sum, col) => sum + col.value,
    0n,
  );
  const openPipelineValue = pipelineColumns
    .filter((col) => isOpenDeal(col.stage))
    .reduce((sum, col) => sum + col.value, 0n);
  const totalDeals = pipelineColumns.reduce((sum, col) => sum + col.total, 0);

  const stats = [
    {
      title: say(language, 'Recognized revenue', 'درآمد شناسایی‌شده'),
      hint: say(language, 'Fulfilled in period', 'تکمیل‌شده در بازه'),
      value: money(language, data.revenue),
      to: '/reports',
      Icon: CircleDollarSign,
      tone: 'accent',
    },
    {
      title: say(language, 'Orders created', 'سفارش‌های ایجادشده'),
      hint: say(language, 'All order statuses', 'همه وضعیت‌های سفارش'),
      value: number(language, orderCount),
      to: '/orders',
      Icon: ShoppingBag,
      tone: 'emerald',
    },
    {
      title: say(language, 'New customers', 'مشتریان جدید'),
      hint: say(language, 'Added in range', 'افزوده‌شده در بازه'),
      value: number(language, data.customers),
      to: '/customers',
      Icon: UserPlus,
      tone: 'amber',
    },
    {
      title: say(language, 'Total customers', 'کل مشتریان'),
      hint: say(language, 'Active workspace base', 'پایگاه مشتریان فضا'),
      value: number(language, data.totalCustomers),
      to: '/customers',
      Icon: UsersRound,
      tone: 'slate',
    },
  ];

  const editable = canEdit(actor.role);

  return (
    <div className="stack">
      <Heading
        title={say(language, 'Overview', 'نمای کلی')}
        subtitle={say(
          language,
          'Sales performance, pipeline health, and recent workspace activity.',
          'عملکرد فروش، سلامت خط فروش و آخرین فعالیت‌های فضای کاری.',
        )}
        action={
          editable && (
            <Link className="outline" href="/orders/new">
              <Plus size={15} aria-hidden="true" />
              {say(language, 'New order', 'سفارش جدید')}
            </Link>
          )
        }
      />

      <section
        className="pipeline-entry"
        aria-label={say(language, 'Sales pipeline', 'خط فروش')}
      >
        <div className="pipeline-entry-copy">
          <strong>
            {say(language, 'Review the sales pipeline', 'خط فروش را مرور کنید')}
          </strong>
          <small>
            {actor.guest
              ? say(
                  language,
                  'Move a proposal to Won and see the board update.',
                  'یک پیشنهاد را به مرحلهٔ موفق منتقل کنید و تغییر تابلو را ببینید.',
                )
              : say(
                  language,
                  'Review active deals and advance opportunities.',
                  'فرصت‌های فعال را مرور کنید و آن‌ها را پیش ببرید.',
                )}
          </small>
        </div>
        <Link className="text-link" href="/pipeline?stage=PROPOSAL">
          {say(language, 'Open pipeline', 'باز کردن خط فروش')}
          <ArrowRight
            size={16}
            className="directional-icon"
            aria-hidden="true"
          />
        </Link>
      </section>

      <OverviewRange language={language} period={period} today={today} />

      <div className="metric-grid">
        {stats.map((stat) => {
          const Icon = stat.Icon;
          return (
            <Link key={stat.title} className="panel metric" href={stat.to}>
              <span className="metric-head">
                <span className="metric-label">
                  <span className={'metric-icon metric-icon-' + stat.tone}>
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <span>{stat.title}</span>
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </span>
              <strong className="metric-value mono">{stat.value}</strong>
              <small className="metric-hint">{stat.hint}</small>
            </Link>
          );
        })}
      </div>

      <div className="analytics-split">
        <Trend
          language={language}
          title={say(
            language,
            'Revenue by fulfillment date',
            'درآمد بر اساس تاریخ تکمیل',
          )}
          rows={data.revenueSeries}
          start={period.start}
          end={period.end}
          formatter={(value) => money(language, value)}
        />

        <section className="panel stack pipeline-snapshot">
          <div className="section-title">
            <div className="section-title-group">
              <h2>{say(language, 'Pipeline health', 'سلامت خط فروش')}</h2>
              <small className="subtitle">
                {say(
                  language,
                  `${number(language, totalDeals)} opportunities · ${money(language, openPipelineValue)} open`,
                  `${number(language, totalDeals)} فرصت · ${money(language, openPipelineValue)} باز`,
                )}
              </small>
            </div>
          </div>

          {pipelineTotalValue > 0n && (
            <div className="stage-bar" aria-hidden="true">
              {pipelineColumns.map((col) => {
                if (col.value <= 0n) return null;
                const width =
                  Number((col.value * 1000n) / pipelineTotalValue) / 10;
                return (
                  <span
                    key={col.stage}
                    data-stage={col.stage}
                    style={{ width: Math.max(width, 3) + '%' }}
                    title={
                      label(language, col.stage) +
                      ': ' +
                      money(language, col.value)
                    }
                  />
                );
              })}
            </div>
          )}

          <ul className="stage-breakdown">
            {pipelineColumns.map((col) => {
              const share =
                pipelineTotalValue > 0n
                  ? Math.round(
                      Number((col.value * 10000n) / pipelineTotalValue) / 100,
                    )
                  : 0;
              return (
                <li key={col.stage}>
                  <span className="stage-name">
                    <i
                      className="stage-dot"
                      data-stage={col.stage}
                      aria-hidden="true"
                    />
                    <span>{label(language, col.stage)}</span>
                    <small className="stage-count">
                      {number(language, col.total)}
                    </small>
                  </span>
                  <span className="stage-figures">
                    <strong className="mono">
                      {money(language, col.value)}
                    </strong>
                    <small className="mono">{number(language, share)}%</small>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="ops-split">
        <section className="panel stack">
          <div className="section-title">
            <h2>{say(language, 'Recent orders', 'سفارش‌های اخیر')}</h2>
            <Link href="/orders" className="text-link">
              {say(language, 'View orders', 'مشاهده سفارش‌ها')}
            </Link>
          </div>
          <OrderTable language={language} rows={data.recent} />
        </section>

        <section className="panel stack">
          <div className="section-title">
            <h2>{say(language, 'Recent activity', 'فعالیت اخیر')}</h2>
            <Link href="/activity" className="text-link">
              {say(language, 'View activity', 'مشاهده فعالیت‌ها')}
            </Link>
          </div>
          <History rows={recentActivity.rows.slice(0, 6)} language={language} />
        </section>
      </div>
    </div>
  );
}
