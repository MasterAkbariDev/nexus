import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { history } from '@/features/operations/activity';
import { money, number, say } from '@/features/operations/i18n';
import { OrderTable } from '@/features/operations/order-view';
import { PeriodFilter, Trend } from '@/features/operations/report-view';
import { report, reportQuery } from '@/features/operations/reports';
import {
  Heading,
  History,
  type SearchParams,
} from '@/features/operations/views';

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
  const period = reportQuery({ from: params.from, to: params.to });
  const [data, recentActivity] = await Promise.all([
    report(actor.workspaceId, period),
    history(actor, undefined, 1),
  ]);
  const orderCount = data.stats.reduce(
    (total, row) => total + row._count._all,
    0,
  );
  const stats = [
    {
      title: say(language, 'Recognized revenue', 'درآمد شناسایی‌شده'),
      value: money(language, data.revenue),
      to: '/reports',
    },
    {
      title: say(language, 'Orders created', 'سفارش‌های ایجادشده'),
      value: number(language, orderCount),
      to: '/orders',
    },
    {
      title: say(language, 'New customers', 'مشتریان جدید'),
      value: number(language, data.customers),
      to: '/customers',
    },
    {
      title: say(language, 'Total customers', 'کل مشتریان'),
      value: number(language, data.totalCustomers),
      to: '/customers',
    },
  ];
  return (
    <div className="stack">
      <Heading
        title={say(language, 'Overview', 'نمای کلی')}
        subtitle={say(
          language,
          'Sales performance and recent workspace activity.',
          'عملکرد فروش و آخرین فعالیت‌های فضای کاری.',
        )}
      />
      <PeriodFilter language={language} period={period} overview />
      <div className="metric-grid">
        {stats.map((stat) => (
          <Link key={stat.title} className="panel metric" href={stat.to}>
            <span className="metric-head">
              <span>{stat.title}</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </span>
            <strong className="metric-value mono">{stat.value}</strong>
          </Link>
        ))}
      </div>
      <div className="split">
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
        <section className="panel stack">
          <div className="section-title">
            <h2>{say(language, 'Recent activity', 'فعالیت اخیر')}</h2>
            <Link href="/activity" className="text-link">
              {say(language, 'View activity', 'مشاهده فعالیت‌ها')}
            </Link>
          </div>
          <History rows={recentActivity.rows.slice(0, 5)} language={language} />
        </section>
      </div>
      <section className="panel stack">
        <div className="section-title">
          <h2>{say(language, 'Recent orders', 'سفارش‌های اخیر')}</h2>
          <Link href="/orders" className="text-link">
            {say(language, 'View orders', 'مشاهده سفارش‌ها')}
          </Link>
        </div>
        <OrderTable language={language} rows={data.recent} />
      </section>
    </div>
  );
}
