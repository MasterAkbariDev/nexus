'use client';

import { useActionState, useId, useState, type ReactNode } from 'react';
import type { Feedback } from './feedback';
import { feedbackText, label, say, type Language } from './i18n';

export type FormAction = (state: Feedback, form: FormData) => Promise<Feedback>;

export function MutationForm({
  action,
  language,
  children,
  className,
  id,
}: {
  action: FormAction;
  language: Language;
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const [copied, setCopied] = useState('');
  async function copyInvite(path: string) {
    try {
      await navigator.clipboard.writeText(
        new URL(path, window.location.origin).href,
      );
      setCopied(path);
    } catch {
      setCopied('');
    }
  }
  return (
    <form action={submit} className={className} id={id}>
      <fieldset disabled={pending} className="mutation-fields">
        {children}
      </fieldset>
      {state.code === 'INVITE' && (
        <div className="notice">
          <p>
            {say(
              language,
              'Invitation created. The link expires in 24 hours.',
              'دعوت‌نامه ایجاد شد. پیوند تا ۲۴ ساعت معتبر است.',
            )}
          </p>
          <a href={state.path} referrerPolicy="no-referrer">
            {say(language, 'Open invitation link', 'باز کردن پیوند دعوت')}
          </a>
          <button
            className="outline"
            type="button"
            onClick={() => copyInvite(state.path)}
          >
            {say(language, 'Copy link', 'کپی پیوند')}
          </button>
          <p role="status">
            {copied === state.path
              ? say(language, 'Link copied.', 'پیوند کپی شد.')
              : ''}
          </p>
        </div>
      )}
      {state.code && state.code !== 'INVITE' && (
        <p
          className="form-feedback"
          role={state.code === 'SAVED' ? 'status' : 'alert'}
        >
          {feedbackText(language, state.code)}
        </p>
      )}
    </form>
  );
}

export function ConfirmButton({
  language,
  title,
  description,
  action,
  id,
  version,
}: {
  language: Language;
  title: string;
  description: string;
  action: FormAction;
  id: string;
  version?: number;
}) {
  const [shown, setShown] = useState(false);
  const confirmationId = useId();
  return (
    <div className="confirmation-block">
      <button
        className="outline"
        aria-expanded={shown}
        aria-controls={confirmationId}
        type="button"
        onClick={() => setShown(!shown)}
      >
        {title}
      </button>
      <section hidden={!shown} id={confirmationId} className="notice">
        <p>{description}</p>
        <MutationForm action={action} language={language}>
          <input type="hidden" name="id" value={id} />
          {version !== undefined && (
            <input type="hidden" name="version" value={version} />
          )}
          <div className="tools">
            <button
              className="outline"
              type="button"
              onClick={() => setShown(false)}
            >
              {say(language, 'Cancel', 'لغو')}
            </button>
            <button className="danger">
              {say(language, 'Confirm', 'تأیید')}
            </button>
          </div>
        </MutationForm>
      </section>
    </div>
  );
}

export function MoveForm({
  action,
  language,
  id,
  version,
  current,
  options,
  name,
}: {
  action: FormAction;
  language: Language;
  id: string;
  version: number;
  current: string;
  options: readonly string[];
  name: string;
}) {
  return (
    <MutationForm action={action} language={language}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="previous" value={current} />
      <label className="field">
        {name}
        <select name="next" defaultValue="" required>
          <option value="" disabled>
            {say(language, 'Select destination', 'انتخاب مقصد')}
          </option>
          {options.map((value) => (
            <option key={value} value={value}>
              {label(language, value)}
            </option>
          ))}
        </select>
      </label>
      <button className="primary">
        {say(language, 'Apply change', 'اعمال تغییر')}
      </button>
    </MutationForm>
  );
}
