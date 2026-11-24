import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { preferences } from '../lib/preferences';
import './globals.css';
import './operations.css';
import './portfolio.css';

export const metadata: Metadata = {
  title: 'Nexus',
  description:
    'A bilingual CRM demo for managing customers, orders, and sales opportunities.',
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { language, theme } = await preferences();
  return (
    <html
      lang={language}
      dir={language === 'fa' ? 'rtl' : 'ltr'}
      data-theme={theme}
    >
      <body>{children}</body>
    </html>
  );
}
