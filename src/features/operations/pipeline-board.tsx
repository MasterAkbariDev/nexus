'use client';

import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { dealMoveAction } from './actions';
import { dealTransitions, type DealStage } from './deal-stages';
import type { listPipeline } from './deals';
import type { DealMoveFeedback } from './feedback';
import { feedbackText, label, money, number, say, type Language } from './i18n';
import { Empty } from './views';

type Column = Awaited<ReturnType<typeof listPipeline>>['columns'][number];

export function PipelineBoard({
  columns,
  language,
  editable,
  initialStage,
  children,
}: {
  columns: Column[];
  language: Language;
  editable: boolean;
  initialStage: DealStage;
  children: ReactNode;
}) {
  const [stage, setStage] = useState(initialStage);
  const announcement = useRef<HTMLParagraphElement>(null);
  const [feedback, move, pending] = useActionState(
    async (
      last: DealMoveFeedback,
      form: FormData,
    ): Promise<DealMoveFeedback> => {
      const result = await dealMoveAction(last, form);
      if (result.moved) setStage(result.moved.stage);
      return result;
    },
    {},
  );
  const moved = feedback.moved;
  useEffect(() => {
    if (!moved) return;
    const card = document.getElementById('deal-' + moved.id);
    (card ?? announcement.current)?.focus();
  }, [moved]);

  const message = moved
    ? say(
        language,
        moved.title + ' moved to ' + label(language, moved.stage) + '.',
        'فرصت «' +
          moved.title +
          '» به مرحلهٔ «' +
          label(language, moved.stage) +
          '» منتقل شد.',
      )
    : feedback.code
      ? feedbackText(language, feedback.code)
      : '';

  return (
    <section
      className="deal-board"
      aria-label={say(language, 'Opportunity board', 'تابلوی فرصت‌ها')}
      aria-busy={pending}
    >
      <div className="deal-board-tools">
        {children}
        <Link className="text-link" href="/activity?kind=DEAL">
          {say(language, 'Deal activity', 'فعالیت فرصت‌ها')}
          <ChevronRight
            size={16}
            className="directional-icon"
            aria-hidden="true"
          />
        </Link>
      </div>
      <div className="deal-board-feedback">
        <p ref={announcement} tabIndex={-1} role="status">
          {moved ? message : ''}
        </p>
        <p role="alert">{moved ? '' : message}</p>
        {pending && (
          <small>
            {say(language, 'Moving opportunity…', 'در حال انتقال فرصت…')}
          </small>
        )}
      </div>
      <div
        className="deal-stage-picker"
        role="group"
        aria-label={say(
          language,
          'Filter board by stage',
          'نمایش فرصت‌ها بر اساس مرحله',
        )}
      >
        {columns.map((column) => (
          <button
            key={column.stage}
            type="button"
            aria-pressed={stage === column.stage}
            aria-controls={'lane-' + column.stage}
            onClick={() => setStage(column.stage)}
          >
            <span>{label(language, column.stage)}</span>
            <small>{number(language, column.total)}</small>
          </button>
        ))}
      </div>
      <div className="pipeline-grid">
        {columns.map((column) => (
          <section
            key={column.stage}
            className="pipeline-lane"
            data-stage={column.stage}
            data-selected={stage === column.stage}
            id={'lane-' + column.stage}
            aria-labelledby={'lane-title-' + column.stage}
          >
            <header>
              <h2 id={'lane-title-' + column.stage}>
                {label(language, column.stage)}
              </h2>
              <span>{number(language, column.total)}</span>
              <small>{money(language, column.value)}</small>
            </header>
            {column.rows.length > 0 ? (
              <ol>
                {column.rows.map((deal) => {
                  const destinations = dealTransitions[column.stage];
                  return (
                    <li className="pipeline-card" key={deal.id}>
                      <Link
                        className="pipeline-card-title"
                        id={'deal-' + deal.id}
                        href={'/pipeline/' + deal.id}
                      >
                        <bdi>{deal.title}</bdi>
                      </Link>
                      <p>
                        <bdi>{deal.customerName}</bdi>
                      </p>
                      <div className="pipeline-card-footer">
                        <strong>{money(language, deal.valueCents)}</strong>
                        {editable && destinations.length > 0 && (
                          <details className="deal-move" name="deal-stage-move">
                            <summary
                              aria-label={say(
                                language,
                                'Move ' + deal.title,
                                'انتقال ' + deal.title,
                              )}
                            >
                              <span>{say(language, 'Move', 'انتقال')}</span>
                              <ChevronDown size={10} aria-hidden="true" />
                            </summary>
                            <form action={move}>
                              <input type="hidden" name="id" value={deal.id} />
                              <input
                                type="hidden"
                                name="version"
                                value={deal.version}
                              />
                              <input
                                type="hidden"
                                name="previous"
                                value={column.stage}
                              />
                              <fieldset
                                disabled={pending}
                                aria-label={say(
                                  language,
                                  'Move to',
                                  'انتقال به',
                                )}
                              >
                                {destinations.map((destination) => (
                                  <button
                                    key={destination}
                                    name="next"
                                    value={destination}
                                  >
                                    {label(language, destination)}
                                  </button>
                                ))}
                              </fieldset>
                            </form>
                          </details>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <Empty>
                {say(
                  language,
                  'No matching opportunities',
                  'فرصت مطابقی یافت نشد',
                )}
              </Empty>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}
