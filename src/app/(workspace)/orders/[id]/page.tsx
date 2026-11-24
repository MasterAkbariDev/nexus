import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import {
  orderDeleteAction,
  orderMoveAction,
} from '@/features/operations/actions';
import { ConfirmButton, MoveForm } from '@/features/operations/controls';
import { orderTransitions, uuid } from '@/features/operations/contracts';
import { date, money, number, say } from '@/features/operations/i18n';
import { OrderEditor } from '@/features/operations/order-view';
import { customerOptions, orderById } from '@/features/operations/orders';
import { Badge, Heading } from '@/features/operations/views';

export default async function OrderDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user, { language }] = await Promise.all([
    params,
    requireUser(),
    preferences(),
  ]);
  if (!uuid.safeParse(id).success) notFound();
  const order = await orderById(user.workspaceId, id);
  if (!order) notFound();
  const editable = canEdit(user.role) && order.status === 'DRAFT';
  const options = orderTransitions[order.status];
  return (
    <div className="stack">
      <Link className="text-link fit" href="/orders">
        {say(language, 'Back to orders', 'بازگشت به سفارش‌ها')}
      </Link>
      <Heading
        title={order.reference}
        action={<Badge language={language} value={order.status} />}
      />
      <section className="panel stack">
        <div className="summary-grid">
          <div>
            <small>{say(language, 'Customer', 'مشتری')}</small>
            <strong>
              {order.customerId ? (
                <Link
                  className="text-link"
                  href={'/customers/' + order.customerId}
                >
                  {order.customerName}
                </Link>
              ) : (
                order.customerName
              )}
            </strong>
          </div>
          <div>
            <small>{say(language, 'Total', 'مجموع')}</small>
            <strong>{money(language, order.totalCents)}</strong>
          </div>
          <div>
            <small>{say(language, 'Created', 'ایجاد')}</small>
            <strong>{date(language, order.createdAt)}</strong>
          </div>
          {order.fulfilledAt && (
            <div>
              <small>{say(language, 'Fulfilled', 'تکمیل')}</small>
              <strong>{date(language, order.fulfilledAt)}</strong>
            </div>
          )}
        </div>
        <div
          className="table-frame ops-table"
          tabIndex={0}
          aria-label={say(language, 'Line items', 'اقلام سفارش')}
        >
          <table>
            <thead>
              <tr>
                {[
                  ['Description', 'شرح'],
                  ['Quantity', 'تعداد'],
                  ['Unit price', 'قیمت واحد'],
                  ['Total', 'مجموع'],
                ].map(([en, fa]) => (
                  <th key={en} scope="col">
                    {say(language, en, fa)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {order.lines.map((line) => (
                <tr key={line.id}>
                  <td>{line.description}</td>
                  <td>{number(language, line.quantity)}</td>
                  <td>{money(language, line.unitCents)}</td>
                  <td>
                    {money(language, line.unitCents * BigInt(line.quantity))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {editable && (
        <section className="panel stack">
          <h2>{say(language, 'Edit draft', 'ویرایش پیش‌نویس')}</h2>
          <OrderEditor
            language={language}
            customers={await customerOptions(user.workspaceId)}
            order={order}
          />
        </section>
      )}
      {canEdit(user.role) && options.length > 0 && (
        <section className="panel stack">
          <h2>{say(language, 'Order status', 'وضعیت سفارش')}</h2>
          <MoveForm
            action={orderMoveAction}
            language={language}
            id={id}
            version={order.version}
            current={order.status}
            options={options}
            name={say(language, 'Next status', 'وضعیت بعدی')}
          />
          {user.role === 'ADMIN' && order.status === 'DRAFT' && (
            <ConfirmButton
              language={language}
              action={orderDeleteAction}
              id={id}
              version={order.version}
              title={say(language, 'Delete draft', 'حذف پیش‌نویس')}
              description={say(
                language,
                'This permanently deletes this draft and its line items.',
                'این پیش‌نویس و اقلام آن برای همیشه حذف می‌شوند.',
              )}
            />
          )}
        </section>
      )}
    </div>
  );
}
