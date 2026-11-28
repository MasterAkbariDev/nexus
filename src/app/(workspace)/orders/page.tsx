import Link from 'next/link';
import { Plus } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { orderStatuses } from '@/features/operations/contracts';
import { label, say } from '@/features/operations/i18n';
import { OrderTable } from '@/features/operations/order-view';
import {
  listOrders,
  orderPageSize,
  orderQuery,
} from '@/features/operations/orders';
import { Heading, Pager, type SearchParams } from '@/features/operations/views';

export default async function Orders({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [user, { language }, params] = await Promise.all([
    requireUser(),
    preferences(),
    searchParams,
  ]);
  const query = orderQuery.parse(params);
  const { rows, page, total } = await listOrders(user.workspaceId, query);
  return (
    <div className="stack">
      <Heading
        title={say(language, 'Orders', 'سفارش‌ها')}
        subtitle={say(
          language,
          'Track sales from draft through fulfillment.',
          'فروش را از پیش‌نویس تا تکمیل پیگیری کنید.',
        )}
        action={
          canEdit(user.role) && (
            <Link className="primary" href="/orders/new">
              <Plus size={17} aria-hidden="true" />
              {say(language, 'New order', 'سفارش جدید')}
            </Link>
          )
        }
      />
      <form action="/orders" method="get" className="filter-grid">
        {query.customer && (
          <input type="hidden" name="customer" value={query.customer} />
        )}
        <label className="field">
          {say(language, 'Search orders', 'جستجوی سفارش‌ها')}
          <input
            name="q"
            defaultValue={query.q}
            placeholder={say(
              language,
              'Reference or customer',
              'شناسه یا مشتری',
            )}
          />
        </label>
        <label className="field">
          {say(language, 'Status', 'وضعیت')}
          <select name="status" defaultValue={query.status ?? ''}>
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
        <label className="field">
          {say(language, 'Sort by', 'مرتب‌سازی')}
          <select name="sort" defaultValue={query.sort}>
            <option value="recent">
              {say(language, 'Newest', 'جدیدترین')}
            </option>
            <option value="oldest">
              {say(language, 'Oldest', 'قدیمی‌ترین')}
            </option>
            <option value="total">
              {say(language, 'Highest amount', 'بیشترین مبلغ')}
            </option>
          </select>
        </label>
        <button className="outline">
          {say(language, 'Apply filters', 'اعمال فیلترها')}
        </button>
        {query.customer && (
          <Link className="outline" href="/orders">
            {say(
              language,
              'Show orders for all customers',
              'نمایش سفارش‌های همه مشتریان',
            )}
          </Link>
        )}
      </form>
      <OrderTable language={language} rows={rows} />
      <Pager
        language={language}
        page={page}
        size={orderPageSize}
        total={total}
        path="/orders"
        filters={{
          q: query.q,
          status: query.status,
          sort: query.sort,
          customer: query.customer,
        }}
      />
    </div>
  );
}
