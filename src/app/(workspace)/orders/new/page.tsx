import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { say } from '@/features/operations/i18n';
import { OrderEditor } from '@/features/operations/order-view';
import { customerOptions } from '@/features/operations/orders';
import { Heading } from '@/features/operations/views';

export default async function NewOrder() {
  const [user, { language }] = await Promise.all([
    requireUser(),
    preferences(),
  ]);
  if (!canEdit(user.role)) notFound();
  const customers = await customerOptions(user.workspaceId);
  return (
    <div className="stack">
      <Heading title={say(language, 'New order', 'سفارش جدید')} />
      <section className="panel">
        <OrderEditor language={language} customers={customers} />
      </section>
    </div>
  );
}
