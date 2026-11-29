import type { Metadata } from 'next';
import { JetBrains_Mono, Plus_Jakarta_Sans, Vazirmatn } from 'next/font/google';
import type { ReactNode } from 'react';
import { preferences } from '../lib/preferences';
import './globals.css';
import './operations.css';
import './portfolio.css';
import './sales.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const vazir = Vazirmatn({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-fa',
  display: 'swap',
});

const mono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Nexus — Bilingual CRM & Sales Operations',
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
      className={`${sans.variable} ${vazir.variable} ${mono.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
