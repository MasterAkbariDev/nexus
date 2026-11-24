'use client';

import { Globe2, Moon, Sun } from 'lucide-react';
import { useFormStatus } from 'react-dom';
import { say, type Language } from '@/features/operations/i18n';
import { setPreference } from '../preference-actions';
import type { ReactNode } from 'react';

function PreferenceButton({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      className="icon-button preference-button"
      name="value"
      value={value}
      aria-label={label}
      disabled={pending}
      aria-busy={pending}
    >
      {children}
    </button>
  );
}

export function PreferenceControls({
  language,
  theme,
}: {
  language: Language;
  theme: 'light' | 'dark';
}) {
  return (
    <>
      <form action={setPreference}>
        <input type="hidden" name="name" value="language" />
        <PreferenceButton
          label={say(language, 'تغییر زبان به فارسی', 'Switch to English')}
          value={language === 'fa' ? 'en' : 'fa'}
        >
          <Globe2 size={18} aria-hidden="true" />
          <span aria-hidden="true">{language.toUpperCase()}</span>
        </PreferenceButton>
      </form>
      <form action={setPreference}>
        <input type="hidden" name="name" value="theme" />
        <PreferenceButton
          label={say(language, 'Toggle theme', 'تغییر پوسته')}
          value={theme === 'light' ? 'dark' : 'light'}
        >
          {theme === 'light' ? (
            <Moon size={18} aria-hidden="true" />
          ) : (
            <Sun size={18} aria-hidden="true" />
          )}
        </PreferenceButton>
      </form>
    </>
  );
}
