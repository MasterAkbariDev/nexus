import Link from 'next/link';
import type { ReactNode } from 'react';
import type { ActivityEvent } from '../../generated/prisma/client';
import { date, label, number, say, type Language } from './i18n';

export type SearchParams = Promise<
  Record<string, string | string[] | undefined>
>;

export function Heading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <header className="ops-heading">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Badge({
  language,
  value,
}: {
  language: Language;
  value: string;
}) {
  const variant = ['ACTIVE', 'FULFILLED', 'WON'].includes(value)
    ? 'active'
    : [
          'DRAFT',
          'NEW',
          'PROSPECT',
          'CONFIRMED',
          'QUALIFIED',
          'PROPOSAL',
        ].includes(value)
      ? 'prospect'
      : 'inactive';
  return (
    <span className={'status status-' + variant}>{label(language, value)}</span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Pager({
  language,
  page,
  size,
  total,
  path,
  filters,
}: {
  language: Language;
  page: number;
  size: number;
  total: number;
  path: string;
  filters?: Record<string, string | undefined>;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages < 2) return null;
  const url = (value: number) => {
    const params = new URLSearchParams({ page: String(value) });
    for (const [name, item] of Object.entries(filters ?? {}))
      if (item) params.set(name, item);
    return path + '?' + params.toString();
  };
  return (
    <nav
      className="ops-pager"
      aria-label={say(language, 'Pagination', 'صفحه‌بندی')}
    >
      {page > 1 && (
        <Link className="outline" href={url(page - 1)}>
          {say(language, 'Previous', 'قبلی')}
        </Link>
      )}
      <span aria-current="page" className="page-number">
        {number(language, page)} / {number(language, pages)}
      </span>
      {page < pages && (
        <Link className="outline" href={url(page + 1)}>
          {say(language, 'Next', 'بعدی')}
        </Link>
      )}
    </nav>
  );
}

export function CustomerSelect({
  language,
  customers,
  value,
}: {
  language: Language;
  customers: { id: string; name: string; company: string }[];
  value?: string;
}) {
  return (
    <label className="field">
      {say(language, 'Customer', 'مشتری')}
      <select required name="customerId" defaultValue={value ?? ''}>
        <option value="" disabled>
          {say(language, 'Select a customer', 'انتخاب مشتری')}
        </option>
        {customers.map((customer) => (
          <option key={customer.id} value={customer.id}>
            {customer.name} · {customer.company}
          </option>
        ))}
      </select>
    </label>
  );
}

export function History({
  language,
  rows,
}: {
  language: Language;
  rows: ActivityEvent[];
}) {
  if (!rows.length)
    return (
      <Empty>
        {say(
          language,
          'No activity matches these filters.',
          'فعالیتی مطابق فیلترها یافت نشد.',
        )}
      </Empty>
    );
  return (
    <ol className="timeline">
      {rows.map((row) => (
        <li key={row.id}>
          <div>
            <strong>
              {label(language, row.action)} · {row.label}
            </strong>
            <p>
              {label(language, row.kind)} · {row.actorName}
              {row.detail ? ' · ' + label(language, row.detail) : ''}
            </p>
          </div>
          <time dateTime={row.createdAt.toISOString()}>
            {date(language, row.createdAt)}
          </time>
        </li>
      ))}
    </ol>
  );
}
