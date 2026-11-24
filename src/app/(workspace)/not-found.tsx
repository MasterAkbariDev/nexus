import Link from 'next/link';
import { preferences } from '@/lib/preferences';
import { say } from '@/features/operations/i18n';

export default async function WorkspaceNotFound() {
  const { language } = await preferences();

  return (
    <section className="panel stack">
      <h1>{say(language, 'Page not found', 'صفحه پیدا نشد')}</h1>
      <p>
        {say(
          language,
          'This page is unavailable in your workspace.',
          'این صفحه در فضای کاری شما در دسترس نیست.',
        )}
      </p>
      <Link className="outline fit" href="/">
        {say(language, 'Back to overview', 'بازگشت به نمای کلی')}
      </Link>
    </section>
  );
}
