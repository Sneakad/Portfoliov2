'use client';

import { useEffect, useState } from 'react';
import { THEME_KEY, getTheme, setTheme, type SiteTheme } from '@/lib/mode';

/**
 * Sun / moon switch, saved in localStorage. Both icons are always rendered and CSS
 * (html[data-theme]) decides which shows, so there's no flash before hydration.
 */
export default function ThemeToggle({ variant = 'dither' }: { variant?: 'dither' | 'simple' }) {
  const [theme, set] = useState<SiteTheme>('dark');

  useEffect(() => {
    set(getTheme());
    const onTheme = () => set(getTheme());
    // another tab changed it
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_KEY || !e.newValue) return;
      const t: SiteTheme = e.newValue === 'light' ? 'light' : 'dark';
      if (t === getTheme()) return;
      document.documentElement.setAttribute('data-theme', t);
      window.dispatchEvent(new CustomEvent('site-theme', { detail: t }));
    };
    window.addEventListener('site-theme', onTheme);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('site-theme', onTheme);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const dark = theme === 'dark';
  const cls =
    variant === 'simple'
      ? 'relative flex h-9 w-9 items-center justify-center rounded-lg text-ink transition-colors hover:bg-[#F4F4F4]'
      : 'relative flex h-11 w-11 items-center justify-center border border-line bg-paper text-ink transition-[transform,box-shadow] duration-150 hover:-translate-x-[3px] hover:-translate-y-[3px] hover:bg-acc hover:shadow-[3px_3px_0_var(--ink)]';

  return (
    <button
      type="button"
      className={cls}
      onClick={() => setTheme(getTheme() === 'dark' ? 'light' : 'dark')}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
      suppressHydrationWarning
    >
      <svg className="theme-ico theme-ico-sun absolute" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
        <rect x="8" y="8" width="8" height="8" />
        <path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" />
      </svg>
      <svg className="theme-ico theme-ico-moon absolute" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter" aria-hidden="true">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}
