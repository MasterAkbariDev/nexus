'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  Activity,
  ChartNoAxesCombined,
  Columns3,
  Ellipsis,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  ShoppingBag,
  UsersRound,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { say, type Language } from '@/features/operations/i18n';

const sections = [
  { path: '/', en: 'Overview', fa: 'نمای کلی', Icon: LayoutDashboard },
  { path: '/customers', en: 'Customers', fa: 'مشتریان', Icon: UsersRound },
  { path: '/orders', en: 'Orders', fa: 'سفارش‌ها', Icon: ShoppingBag },
  { path: '/pipeline', en: 'Pipeline', fa: 'خط فروش', Icon: Columns3 },
  {
    path: '/reports',
    en: 'Reports',
    fa: 'گزارش‌ها',
    Icon: ChartNoAxesCombined,
  },
  { path: '/activity', en: 'Activity', fa: 'فعالیت‌ها', Icon: Activity },
  { path: '/users', en: 'Users', fa: 'کاربران', Icon: ShieldCheck },
  { path: '/settings', en: 'Settings', fa: 'تنظیمات', Icon: Settings },
];

export function WorkspaceNavigation({
  language,
  admin,
}: {
  language: Language;
  admin: boolean;
}) {
  const pathname = usePathname();
  const menu = useRef<HTMLDialogElement>(null);
  const menuId = useId();
  const [open, setOpen] = useState(false);
  const links = sections.filter(({ path }) => admin || path !== '/users');
  const more = links.slice(4);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 761px)');
    const closeOnDesktop = () => {
      if (desktop.matches) menu.current?.close();
    };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
  const isActive = (path: string) =>
    path === pathname || (path !== '/' && pathname.startsWith(path + '/'));
  const renderLink = (
    { path, en, fa, Icon }: (typeof sections)[number],
    moreLink = false,
  ) => (
    <Link
      key={path}
      href={path}
      aria-current={isActive(path) ? 'page' : undefined}
      onClick={moreLink ? () => menu.current?.close() : undefined}
    >
      <Icon size={19} aria-hidden="true" />
      <span>{say(language, en, fa)}</span>
    </Link>
  );

  return (
    <>
      <nav
        className="desktop-nav"
        aria-label={say(language, 'Workspace', 'فضای کاری')}
      >
        {links.map((link) => renderLink(link))}
      </nav>
      <nav
        className="phone-nav"
        aria-label={say(language, 'Main navigation', 'ناوبری اصلی')}
      >
        {links.slice(0, 4).map((link) => renderLink(link))}
        <button
          type="button"
          aria-haspopup="dialog"
          aria-controls={menuId}
          aria-expanded={open}
          data-active={more.some(({ path }) => isActive(path))}
          onClick={() => {
            menu.current?.showModal();
            setOpen(true);
          }}
        >
          <Ellipsis size={21} aria-hidden="true" />
          <span>{say(language, 'More', 'بیشتر')}</span>
        </button>
      </nav>
      <dialog
        ref={menu}
        id={menuId}
        className="phone-menu"
        aria-labelledby={menuId + '-title'}
        onClose={() => setOpen(false)}
      >
        <header>
          <h2 id={menuId + '-title'}>
            {say(language, 'Workspace', 'فضای کاری')}
          </h2>
          <button
            type="button"
            className="icon-button"
            aria-label={say(language, 'Close menu', 'بستن منو')}
            onClick={() => menu.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <nav
          aria-label={say(language, 'More workspace sections', 'بخش‌های بیشتر')}
        >
          {more.map((link) => renderLink(link, true))}
        </nav>
      </dialog>
    </>
  );
}
