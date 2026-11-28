import Link from 'next/link';
import { ArrowLeft, Plus } from 'lucide-react';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { addNoteAction } from '@/features/operations/actions';
import { history } from '@/features/operations/activity';
import { optionalPage, uuid } from '@/features/operations/contracts';
import { MutationForm } from '@/features/operations/controls';
import { date, money, number, say } from '@/features/operations/i18n';
import { OrderTable } from '@/features/operations/order-view';
import {
  Badge,
  Empty,
  Heading,
  History,
  Pager,
  type SearchParams,
} from '@/features/operations/views';

export default async function CustomerDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const [{ id }, { language }, actor, query] = await Promise.all([
    params,
    preferences(),
    requireUser(),
    searchParams,
  ]);
  if (!uuid.safeParse(id).success) notFound();
  const [customer, activity] = await Promise.all([
    db().customer.findUnique({
      where: { id, workspaceId: actor.workspaceId },
      include: {
        notes: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 20 },
        orders: { orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 8 },
        deals: { orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }], take: 8 },
      },
    }),
    history(actor, undefined, optionalPage.parse(query.page), id),
  ]);
  if (!customer) notFound();
  const orderVolume = customer.orders.reduce(
    (sum, o) => sum + (o.status === 'CANCELLED' ? 0n : o.totalCents),
    0n,
  );
  const openDealsValue = customer.deals.reduce(
    (sum, d) => sum + (d.stage === 'LOST' ? 0n : d.valueCents),
    0n,
  );
  return (
    <div className="stack">
      <Link className="text-link fit back-link" href="/customers">
        <ArrowLeft size={15} aria-hidden="true" />
        {say(language, 'Back to customers', 'بازگشت به مشتریان')}
      </Link>
      <Heading
        title={customer.name}
        subtitle={customer.company}
        action={
          <div className="quick-actions">
            <Badge language={language} value={customer.status} />
            {canEdit(actor.role) && (
              <Link className="outline" href="/orders/new">
                <Plus size={14} aria-hidden="true" />
                {say(language, 'New order', 'سفارش جدید')}
              </Link>
            )}
          </div>
        }
      />
      <div className="pipeline-summary">
        <div className="panel summary-stat">
          <small>{say(language, 'Recent orders', 'سفارش‌های اخیر')}</small>
          <strong className="mono">{number(language, customer.orders.length)}</strong>
        </div>
        <div className="panel summary-stat">
          <small>{say(language, 'Order volume', 'حجم سفارش‌ها')}</small>
          <strong className="mono">{money(language, orderVolume)}</strong>
        </div>
        <div className="panel summary-stat">
          <small>{say(language, 'Pipeline value', 'ارزش فرصت‌ها')}</small>
          <strong className="mono">{money(language, openDealsValue)}</strong>
        </div>
        <div className="panel summary-stat">
          <small>{say(language, 'Customer since', 'مشتری از')}</small>
          <strong>{date(language, customer.createdAt)}</strong>
        </div>
      </div>
      <section className="panel summary-grid">
        <div>
          <small>{say(language, 'Email', 'ایمیل')}</small>
          <strong>
            <bdi>{customer.email}</bdi>
          </strong>
        </div>
        <div>
          <small>{say(language, 'Company', 'شرکت')}</small>
          <strong>{customer.company}</strong>
        </div>
      </section>
      <section className="panel stack">
        <h2>{say(language, 'Recent orders', 'سفارش‌های اخیر')}</h2>
        <OrderTable language={language} rows={customer.orders} />
        {customer.orders.length > 0 && (
          <Link className="text-link fit" href={'/orders?customer=' + id}>
            {say(
              language,
              'View all orders for this customer',
              'مشاهده همه سفارش‌های این مشتری',
            )}
          </Link>
        )}
      </section>
      <div className="split">
        <section className="panel stack">
          <h2>{say(language, 'Sales opportunities', 'فرصت‌های فروش')}</h2>
          {!customer.deals.length && (
            <Empty>
              {say(
                language,
                'No linked opportunities.',
                'فرصت مرتبطی وجود ندارد.',
              )}
            </Empty>
          )}
          <ul className="record-list">
            {customer.deals.map((deal) => (
              <li key={deal.id}>
                <Link className="text-link" href={'/pipeline/' + deal.id}>
                  {deal.title}
                </Link>
                <strong>{money(language, deal.valueCents)}</strong>
                <Badge language={language} value={deal.stage} />
              </li>
            ))}
          </ul>
        </section>
        <section className="panel stack">
          <h2>{say(language, 'Notes', 'یادداشت‌ها')}</h2>
          {canEdit(actor.role) && (
            <MutationForm
              language={language}
              action={addNoteAction.bind(null, id)}
            >
              <label className="field">
                {say(language, 'New note', 'یادداشت جدید')}
                <textarea name="body" maxLength={2000} required />
              </label>
              <button className="primary">
                {say(language, 'Add note', 'افزودن یادداشت')}
              </button>
            </MutationForm>
          )}
          {!customer.notes.length && (
            <Empty>
              {say(language, 'No notes yet.', 'هنوز یادداشتی وجود ندارد.')}
            </Empty>
          )}
          <ul className="record-list notes">
            {customer.notes.map((note) => (
              <li key={note.id}>
                <strong>
                  {note.authorName} · {date(language, note.createdAt)}
                </strong>
                <p>{note.body}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
      <section className="panel stack">
        <h2>{say(language, 'Customer activity', 'فعالیت مشتری')}</h2>
        <History language={language} rows={activity.rows} />
        <Pager
          language={language}
          page={activity.page}
          size={15}
          total={activity.total}
          path={'/customers/' + id}
        />
      </section>
    </div>
  );
}
