import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Search } from 'lucide-react';
import { currentUser } from '../../../lib/auth';
import { preferences } from '../../../lib/preferences';
import { querySchema, statuses } from '../../../features/customers/contracts';
import {
  canEdit,
  listCustomers,
  pageSize,
} from '../../../features/customers/service';
import { CustomerTable } from '../../../features/customers/table';
import { copy } from '../../../features/customers/copy';

export default async function Customers({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, user, { language }] = await Promise.all([
    searchParams,
    currentUser(),
    preferences(),
  ]);
  if (!user) redirect('/login');
  const query = querySchema.parse(params);
  const result = await listCustomers(user.workspaceId, query);
  const labels = copy[language];
  const url = (page: number, sort = query.sort) => {
    const parameters = new URLSearchParams({ page: String(page), sort });
    if (query.q) parameters.set('q', query.q);
    if (query.status) parameters.set('status', query.status);
    return '/customers?' + parameters.toString();
  };
  const activeOnPage = result.rows.filter((r) => r.status === 'ACTIVE').length;
  const prospectOnPage = result.rows.filter((r) => r.status === 'PROSPECT').length;
  const inactiveOnPage = result.rows.filter((r) => r.status === 'INACTIVE').length;
  return (
    <div className="stack">
      <header className="ops-heading">
        <div>
          <h1>{labels.title}</h1>
          <p className="subtitle">{labels.subtitle}</p>
        </div>
      </header>
      <div className="pipeline-summary">
        <div className="panel summary-stat">
          <small>{language === 'fa' ? 'کل نتایج' : 'Matching'}</small>
          <strong className="mono">{result.total}</strong>
        </div>
        <div className="panel summary-stat">
          <small>{labels.ACTIVE}</small>
          <strong className="mono">{activeOnPage}</strong>
        </div>
        <div className="panel summary-stat">
          <small>{labels.PROSPECT}</small>
          <strong className="mono">{prospectOnPage}</strong>
        </div>
        <div className="panel summary-stat">
          <small>{labels.INACTIVE}</small>
          <strong className="mono">{inactiveOnPage}</strong>
        </div>
      </div>
      <CustomerTable
        rows={result.rows.map(({ id, name, email, company, status }) => ({
          id,
          name,
          email,
          company,
          status,
        }))}
        language={language}
        canEdit={canEdit(user.role)}
        canDelete={user.role === 'ADMIN'}
        sortUrl={url(1, query.sort === 'asc' ? 'desc' : 'asc')}
      >
        <div className="panel toolbar-panel">
          <form className="filters" style={{ margin: 0 }} action="/customers" method="get">
            <label className="search">
              <Search size={17} />
              <input
                aria-label={labels.search}
                name="q"
                placeholder={labels.search}
                defaultValue={query.q}
              />
            </label>
            <select
              aria-label={labels.status}
              name="status"
              defaultValue={query.status ?? ''}
            >
              <option value="">{labels.all}</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {labels[status]}
                </option>
              ))}
            </select>
            <input name="sort" type="hidden" value={query.sort} />
            <button className="outline">{labels.filter}</button>
          </form>
        </div>
      </CustomerTable>
      <div className="pagination">
        <span>
          {result.total === 0
            ? '0'
            : (result.page - 1) * pageSize +
              1 +
              '–' +
              Math.min(result.page * pageSize, result.total)}{' '}
          / {result.total}
        </span>
        <nav aria-label={labels.page}>
          {result.page > 1 && (
            <Link className="outline" href={url(result.page - 1)}>
              {labels.previous}
            </Link>
          )}
          <span aria-current="page" className="page-number">
            {result.page}
          </span>
          {result.page * pageSize < result.total && (
            <Link className="outline" href={url(result.page + 1)}>
              {labels.next}
            </Link>
          )}
        </nav>
      </div>
    </div>
  );
}
