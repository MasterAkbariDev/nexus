import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import { DealEditor } from '@/features/operations/deal-view';
import { say } from '@/features/operations/i18n';
import { customerOptions } from '@/features/operations/orders';
import { Heading } from '@/features/operations/views';

export default async function NewDeal() {
  const [user, { language }] = await Promise.all([
    requireUser(),
    preferences(),
  ]);
  if (!canEdit(user.role)) notFound();
  return (
    <div className="stack">
      <Heading title={say(language, 'New opportunity', 'فرصت جدید')} />
      <section className="panel">
        <DealEditor
          language={language}
          customers={await customerOptions(user.workspaceId)}
        />
      </section>
    </div>
  );
}
