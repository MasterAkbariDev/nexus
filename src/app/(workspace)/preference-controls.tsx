'use client';

import { Globe2, Loader2, Moon, Sun } from 'lucide-react';
import { useState, useTransition } from 'react';
import { say, type Language } from '@/features/operations/i18n';
import { setPreference } from '../preference-actions';

export function PreferenceControls({
  language,
  theme,
}: {
  language: Language;
  theme: 'light' | 'dark';
}) {
  const [optimisticTheme, setOptimisticTheme] = useState<'light' | 'dark'>(
    theme,
  );
  const [, startThemeTransition] = useTransition();
  const [langPending, startLangTransition] = useTransition();

  const nextTheme = optimisticTheme === 'light' ? 'dark' : 'light';
  const nextLanguage = language === 'fa' ? 'en' : 'fa';

  function handleThemeToggle() {
    const target = nextTheme;
    setOptimisticTheme(target);
    document.documentElement.setAttribute('data-theme', target);
    const form = new FormData();
    form.set('name', 'theme');
    form.set('value', target);
    startThemeTransition(async () => {
      await setPreference(form);
    });
  }

  function handleLanguageToggle() {
    const form = new FormData();
    form.set('name', 'language');
    form.set('value', nextLanguage);
    startLangTransition(async () => {
      await setPreference(form);
    });
  }

  return (
    <>
      <button
        type="button"
        className="icon-button preference-button"
        onClick={handleLanguageToggle}
        aria-label={say(language, 'تغییر زبان به فارسی', 'Switch to English')}
        disabled={langPending}
        aria-busy={langPending}
      >
        {langPending ? (
          <Loader2 size={17} className="spin-icon" aria-hidden="true" />
        ) : (
          <Globe2 size={17} aria-hidden="true" />
        )}
        <span aria-hidden="true">{language.toUpperCase()}</span>
      </button>
      <button
        type="button"
        className="icon-button preference-button"
        onClick={handleThemeToggle}
        aria-label={say(language, 'Toggle theme', 'تغییر پوسته')}
      >
        {optimisticTheme === 'light' ? (
          <Moon size={17} aria-hidden="true" />
        ) : (
          <Sun size={17} aria-hidden="true" />
        )}
      </button>
    </>
  );
}
