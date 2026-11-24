import { Download } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { money, number, say } from '@/features/operations/i18n';
import { OrderTable } from '@/features/operations/order-view';
import { PeriodFilter, Trend } from '@/features/operations/report-view';
import { report, reportQuery } from '@/features/operations/reports';
import {
  Badge,
  Empty,
  Heading,
  type SearchParams,
} from '@/features/operations/views';

export default async function Reports({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [actor, { language }, params] = await Promise.all([
    requireUser(),
    preferences(),
    searchParams,
  ]);
  const period = reportQuery(params);
  const data = await report(actor.workspaceId, period);
  const query = new URLSearchParams({ from: period.from, to: period.to });
  if (period.status) query.set('status', period.status);
  return (
    <div className="stack">
      <Heading
        title={say(language, 'Reports', 'گزارش‌ها')}
        subtitle={say(
          language,
          'Compare orders by creation date and status (UTC).',
          'سفارش‌ها را بر اساس تاریخ ایجاد و وضعیت مقایسه کنید (UTC).',
        )}
        action={
          canEdit(actor.role) && (
            <a
              className="outline"
              href={'/api/reports/orders.csv?' + query.toString()}
            >
              <Download size={17} />
              {say(language, 'Export CSV', 'خروجی CSV')}
            </a>
          )
        }
      />
      <PeriodFilter language={language} period={period} />
      <Trend
        language={language}
        title={say(language, 'Orders created', 'سفارش‌های ایجادشده')}
        start={period.start}
        end={period.end}
        rows={data.orderSeries.map(({ date, count }) => ({
          date,
          value: BigInt(count),
        }))}
        formatter={(value) => number(language, Number(value))}
      />
      <div className="split">
        <section className="panel stack">
          <h2>
            {say(
              language,
              'Order totals by status',
              'مجموع سفارش‌ها بر اساس وضعیت',
            )}
          </h2>
          {!data.stats.length && (
            <Empty>
              {say(
                language,
                'No order totals for this period.',
                'مجموع سفارشی برای این بازه وجود ندارد.',
              )}
            </Empty>
          )}
          <ul className="record-list">
            {data.stats.map((row) => (
              <li key={row.status}>
                <Badge language={language} value={row.status} />
                <span>{number(language, row._count._all)}</span>
                <strong>{money(language, row._sum.totalCents ?? 0n)}</strong>
              </li>
            ))}
          </ul>
        </section>
        <section className="panel stack">
          <h2>{say(language, 'Recognized revenue', 'درآمد شناسایی‌شده')}</h2>
          <strong className="metric-value">
            {money(language, data.revenue)}
          </strong>
          <p className="subtitle">
            {say(
              language,
              'Revenue uses fulfillment dates. The status filter applies to the order list.',
              'فروش تکمیل‌شده بر اساس تاریخ تکمیل محاسبه می‌شود و فیلتر وضعیت سفارش بر آن اثر ندارد.',
            )}
          </p>
        </section>
      </div>
      <section className="panel stack">
        <h2>
          {say(language, 'Latest matching orders', 'آخرین سفارش‌های منطبق')}
        </h2>
        <OrderTable rows={data.recent} language={language} />
      </section>
    </div>
  );
}
