import Link from 'next/link';
import { CalendarDays } from 'lucide-react';
import { PeriodFilter } from '@/features/operations/report-view';
import { say, type Language } from '@/features/operations/i18n';
import type { ReportQuery } from '@/features/operations/reports';

const presets = [
  { days: 7, en: '7 days', fa: '۷ روز' },
  { days: 30, en: '30 days', fa: '۳۰ روز' },
  { days: 90, en: '90 days', fa: '۹۰ روز' },
];

export function OverviewRange({
  language,
  period,
  today,
}: {
  language: Language;
  period: ReportQuery;
  today: Date;
}) {
  const to = today.toISOString().slice(0, 10);
  return (
    <div className="overview-range">
      <nav aria-label={say(language, 'Reporting period', 'بازهٔ گزارش')}>
        {presets.map(({ days, en, fa }) => {
          const from = new Date(today.valueOf() - (days - 1) * 86_400_000)
            .toISOString()
            .slice(0, 10);
          const selected = period.from === from && period.to === to;
          const params = new URLSearchParams({ from, to });
          return (
            <Link
              key={days}
              href={days === 30 ? '/' : '/?' + params.toString()}
              aria-current={selected ? 'page' : undefined}
            >
              {say(language, en, fa)}
            </Link>
          );
        })}
      </nav>
      <details key={period.from + period.to} open={!period.valid || undefined}>
        <summary className="outline">
          <CalendarDays size={16} aria-hidden="true" />
          {say(language, 'Custom range', 'بازهٔ دلخواه')}
        </summary>
        <div className="panel overview-custom-range">
          <PeriodFilter language={language} period={period} overview />
        </div>
      </details>
    </div>
  );
}
