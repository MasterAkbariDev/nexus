import Link from 'next/link';
import { orderSave } from './actions';
import { MutationForm } from './controls';
import { date, money, say, type Language } from './i18n';
import { OrderLines } from './order-lines';
import { decimalAmount } from './reports';
import { Badge, CustomerSelect, Empty } from './views';
import type { customerOptions, orderById } from './orders';

type Order = NonNullable<Awaited<ReturnType<typeof orderById>>>;

export function OrderEditor({
  language,
  customers,
  order,
}: {
  language: Language;
  customers: Awaited<ReturnType<typeof customerOptions>>;
  order?: Order;
}) {
  if (!customers.length)
    return (
      <Empty>
        <Link href="/customers">
          {say(
            language,
            'Add a customer before creating an order.',
            'پیش از ایجاد سفارش یک مشتری اضافه کنید.',
          )}
        </Link>
      </Empty>
    );
  return (
    <MutationForm
      key={order?.version}
      language={language}
      action={orderSave.bind(null, order?.id)}
      className="ops-form"
    >
      {order && <input name="version" type="hidden" value={order.version} />}
      <CustomerSelect
        language={language}
        customers={customers}
        value={order?.customerId ?? undefined}
      />
      <OrderLines
        language={language}
        initial={order?.lines.map((line) => ({
          description: line.description,
          quantity: line.quantity,
          price: decimalAmount(line.unitCents),
        }))}
      />
      <button className="primary fit">
        {order
          ? say(language, 'Save order', 'ذخیره سفارش')
          : say(language, 'Create order', 'ایجاد سفارش')}
      </button>
    </MutationForm>
  );
}

export function OrderTable({
  language,
  rows,
}: {
  language: Language;
  rows: Omit<Order, 'lines'>[];
}) {
  if (!rows.length)
    return (
      <Empty>
        {say(
          language,
          'No orders match these filters.',
          'سفارشی مطابق فیلترها یافت نشد.',
        )}
      </Empty>
    );
  return (
    <div
      className="table-frame ops-table order-cards"
      tabIndex={0}
      aria-label={say(language, 'Orders table', 'جدول سفارش‌ها')}
    >
      <table>
        <thead>
          <tr>
            {[
              ['Reference', 'شناسه'],
              ['Customer', 'مشتری'],
              ['Status', 'وضعیت'],
              ['Amount', 'مبلغ'],
              ['Created', 'ایجاد'],
            ].map(([en, fa]) => (
              <th key={en} scope="col">
                {say(language, en, fa)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((order) => (
            <tr key={order.id}>
              <td>
                <Link className="text-link mono" href={'/orders/' + order.id}>
                  {order.reference}
                </Link>
              </td>
              <td>{order.customerName}</td>
              <td>
                <Badge language={language} value={order.status} />
              </td>
              <td className="align-number">
                {money(language, order.totalCents)}
              </td>
              <td>{date(language, order.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
