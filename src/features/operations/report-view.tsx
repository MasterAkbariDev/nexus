import type { ReportQuery } from './reports';
import { orderStatuses } from './contracts';
import { date, label, say, type Language } from './i18n';
import { Empty } from './views';

export function PeriodFilter({
  language,
  period,
  overview = false,
}: {
  language: Language;
  period: ReportQuery;
  overview?: boolean;
}) {
  return (
    <>
      <form
        method="get"
        action={overview ? '/' : '/reports'}
        className="filter-grid"
      >
        <label className="field">
          {say(language, 'From', 'از تاریخ')}
          <input type="date" name="from" required defaultValue={period.from} />
        </label>
        <label className="field">
          {say(language, 'To', 'تا تاریخ')}
          <input type="date" name="to" required defaultValue={period.to} />
        </label>
        {!overview && (
          <label className="field">
            {say(language, 'Status', 'وضعیت')}
            <select name="status" defaultValue={period.status ?? ''}>
              <option value="">
                {say(language, 'All statuses', 'همه وضعیت‌ها')}
              </option>
              {orderStatuses.map((status) => (
                <option key={status} value={status}>
                  {label(language, status)}
                </option>
              ))}
            </select>
          </label>
        )}
        <button className="outline">
          {say(language, 'Apply dates', 'اعمال تاریخ')}
        </button>
      </form>
      {!period.valid && (
        <p role="alert">
          {say(
            language,
            'Use a valid date range of 366 days or fewer. The default period is shown.',
            'بازهٔ معتبر حداکثر ۳۶۶ روز انتخاب کنید. بازهٔ پیش‌فرض نمایش داده شده است.',
          )}
        </p>
      )}
    </>
  );
}

export function Trend({
  language,
  title,
  rows,
  formatter,
  start,
  end,
}: {
  language: Language;
  title: string;
  rows: { date: string; value: bigint }[];
  formatter: (value: bigint) => string;
  start: Date;
  end: Date;
}) {
  const dayMs = 86400000;
  const days = Math.round((end.valueOf() - start.valueOf()) / dayMs);
  const width = Math.max(1, Math.ceil(days / 12));
  const points = Array.from(
    { length: Math.ceil(days / width) },
    (_, index) => ({
      date: new Date(start.valueOf() + index * width * dayMs),
      value: 0n,
    }),
  );
  for (const row of rows) {
    const day = Math.floor(
      (new Date(row.date + 'T00:00:00Z').valueOf() - start.valueOf()) / dayMs,
    );
    const point = points[Math.floor(day / width)];
    if (point) point.value += row.value;
  }
  const maximum = points.reduce(
    (max, point) => (point.value > max ? point.value : max),
    0n,
  );
  const total = points.reduce((sum, point) => sum + point.value, 0n);

  return (
    <section className="panel stack">
      <div className="section-title">
        <h2>{title}</h2>
        {maximum > 0n && (
          <div className="chart-kpis">
            <span className="chart-chip">
              <small>{say(language, 'Total', 'مجموع')}</small>
              <strong className="mono">{formatter(total)}</strong>
            </span>
            <span className="chart-chip">
              <small>{say(language, 'Peak', 'اوج')}</small>
              <strong className="mono">{formatter(maximum)}</strong>
            </span>
          </div>
        )}
      </div>
      {maximum === 0n ? (
        <Empty>
          {say(
            language,
            'No data for this period.',
            'داده‌ای برای این بازه وجود ندارد.',
          )}
        </Empty>
      ) : (
        <div className="chart-frame">
          <div className="chart-axis" dir="ltr" aria-hidden="true">
            <span>{formatter(maximum)}</span>
            <span>{formatter(maximum / 2n)}</span>
            <span>0</span>
          </div>
          <div className="chart-series" dir="ltr" aria-hidden="true">
            {points.map((point) => {
              const pct = Number((point.value * 1000n) / maximum) / 10;
              return (
                <div
                  key={point.date.toISOString()}
                  data-tooltip={
                    date(language, point.date) + ' · ' + formatter(point.value)
                  }
                  title={
                    date(language, point.date) + ' · ' + formatter(point.value)
                  }
                >
                  <span
                    style={{
                      height: pct > 0 ? Math.max(pct, 2.5) + '%' : '0%',
                    }}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="chart-range">
        <small>{date(language, start)}</small>
        <small>{date(language, new Date(end.valueOf() - dayMs))}</small>
      </div>
      <details>
        <summary>
          {say(language, 'View chart data', 'مشاهده داده‌های نمودار')}
        </summary>
        <div className="table-frame ops-table" tabIndex={0} aria-label={title}>
          <table>
            <thead>
              <tr>
                <th scope="col">
                  {say(language, 'Period start', 'شروع بازه')}
                </th>
                <th scope="col">{say(language, 'Value', 'مقدار')}</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date.toISOString()}>
                  <td>{date(language, point.date)}</td>
                  <td className="align-number">{formatter(point.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
