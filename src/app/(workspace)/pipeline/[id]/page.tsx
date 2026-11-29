import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { preferences } from '@/lib/preferences';
import { canEdit } from '@/features/customers/service';
import {
  dealDeleteAction,
  dealMoveAction,
} from '@/features/operations/actions';
import {
  dealStages,
  dealTransitions,
  uuid,
} from '@/features/operations/contracts';
import { ConfirmButton, MoveForm } from '@/features/operations/controls';
import { DealEditor } from '@/features/operations/deal-view';
import { date, label, money, say } from '@/features/operations/i18n';
import { customerOptions } from '@/features/operations/orders';
import { Badge, Heading } from '@/features/operations/views';

export default async function Opportunity({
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
  const deal = await db().deal.findUnique({
    where: { id, workspaceId: user.workspaceId },
  });
  if (!deal) notFound();
  const stages = dealTransitions[deal.stage];
  const currentIdx = dealStages.indexOf(deal.stage);
  return (
    <div className="stack">
      <Link className="text-link fit back-link" href="/pipeline">
        <ArrowLeft size={15} aria-hidden="true" />
        {say(language, 'Back to pipeline', 'بازگشت به خط فروش')}
      </Link>
      <Heading
        title={deal.title}
        action={<Badge value={deal.stage} language={language} />}
      />
      <section className="panel">
        <ol
          className="stepper"
          aria-label={say(language, 'Pipeline stages', 'مراحل خط فروش')}
        >
          {dealStages.map((stage, idx) => {
            const state =
              deal.stage === 'LOST' && stage === 'LOST'
                ? 'cancelled'
                : idx < currentIdx && deal.stage !== 'LOST'
                  ? 'done'
                  : idx === currentIdx
                    ? 'current'
                    : 'upcoming';
            return (
              <li
                key={stage}
                data-state={state}
                aria-current={stage === deal.stage ? 'step' : undefined}
              >
                <span className="stepper-index">{idx + 1}</span>
                <span>{label(language, stage)}</span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="panel summary-grid">
        <div>
          <small>{say(language, 'Customer', 'مشتری')}</small>
          <strong>
            {deal.customerId ? (
              <Link
                className="text-link"
                href={'/customers/' + deal.customerId}
              >
                {deal.customerName}
              </Link>
            ) : (
              deal.customerName
            )}
          </strong>
        </div>
        <div>
          <small>{say(language, 'Estimated value', 'ارزش برآوردی')}</small>
          <strong>{money(language, deal.valueCents)}</strong>
        </div>
        <div>
          <small>{say(language, 'Updated', 'به‌روزرسانی')}</small>
          <strong>{date(language, deal.updatedAt)}</strong>
        </div>
      </section>
      {canEdit(user.role) && stages.length > 0 && (
        <div className="split">
          <section className="panel stack">
            <h2>{say(language, 'Edit opportunity', 'ویرایش فرصت')}</h2>
            <DealEditor
              language={language}
              customers={await customerOptions(user.workspaceId)}
              deal={deal}
            />
          </section>
          <section className="panel stack">
            <h2>{say(language, 'Stage', 'مرحله')}</h2>
            <MoveForm
              action={dealMoveAction}
              language={language}
              id={id}
              version={deal.version}
              current={deal.stage}
              options={stages}
              name={say(language, 'Next stage', 'مرحله بعدی')}
            />
            {user.role === 'ADMIN' && deal.stage === 'NEW' && (
              <ConfirmButton
                language={language}
                id={id}
                version={deal.version}
                action={dealDeleteAction}
                title={say(language, 'Delete opportunity', 'حذف فرصت')}
                description={say(
                  language,
                  'This permanently deletes the opportunity.',
                  'این فرصت برای همیشه حذف می‌شود.',
                )}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
