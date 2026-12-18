'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/lib/dither';
import { site } from '@/data/home';
import ModeToggle, { getMode } from './ModeToggle';
import ThemeToggle from './ThemeToggle';
import LogoMark from './LogoMark';

const GLYPHS = '!<>-_\\/[]{}=+*^?#%&@$01';

/** Text that flickers through ASCII glyphs and locks in left to right while `active`. */
function useScramble(full: string, active: boolean) {
  const [text, setText] = useState(full);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    if (!active || prefersReducedMotion() || getMode() === 'simple') { setText(full); return; }
    let f = 0;
    timer.current = setInterval(() => {
      f++;
      const lock = Math.floor(f / 1.5);
      let out = '';
      for (let i = 0; i < full.length; i++) {
        const ch = full[i];
        out += ch === ' ' || i < lock ? ch : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      setText(out);
      if (lock >= full.length && timer.current) { clearInterval(timer.current); setText(full); }
    }, 32);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [active, full]);

  return text;
}

/**
 * Scrambled text that never changes the layout: the real text stays in place (invisible) to hold
 * the width, and the scramble is drawn over it. Glyphs in proportional fonts differ in width,
 * so without this the whole header shifts while it scrambles.
 */
function ScrambleText({ full, text, className = '' }: { full: string; text: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`relative inline-block whitespace-pre ${className}`}>
      <span className="invisible">{full}</span>
      <span className="absolute left-0 top-0">{text}</span>
    </span>
  );
}

function NavLink({ label, href, external }: { label: string; href: string; external?: boolean }) {
  const [on, setOn] = useState(false);
  const text = useScramble(label, on);
  const props = {
    'aria-label': label,
    onPointerEnter: () => setOn(true),
    onPointerLeave: () => setOn(false),
    onFocus: () => setOn(true),
    onBlur: () => setOn(false),
    className: 'flex gap-1 whitespace-pre px-1.5 py-2.5 transition-colors',
    style: { background: on ? 'var(--acc)' : 'transparent', color: on ? 'var(--coal)' : undefined },
  };
  const inner = (
    <>
      <span aria-hidden="true" style={{ color: on ? 'var(--coal)' : 'transparent' }}>[</span>
      <ScrambleText full={label} text={text} />
      <span aria-hidden="true" style={{ color: on ? 'var(--coal)' : 'transparent' }}>]</span>
    </>
  );
  return external ? (
    <a href={href} target="_blank" rel="noreferrer" {...props}>{inner}</a>
  ) : (
    <Link href={href} {...props}>{inner}</Link>
  );
}

const BOX =
  'h-11 w-11 items-center justify-center border border-line bg-paper text-ink transition-[transform,box-shadow] duration-150 hover:-translate-x-[3px] hover:-translate-y-[3px] hover:bg-acc hover:shadow-[3px_3px_0_var(--ink)]';

function GithubButton({ className = '' }: { className?: string }) {
  return (
    <a
      href={site.github}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="GitHub (opens in a new tab)"
      title="GitHub"
      className={`${BOX} ${className}`}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      </svg>
    </a>
  );
}

export default function SiteHeader({ page = 'home' }: { page?: 'home' | 'project' }) {
  const base = page === 'home' ? '' : '/';
  const [logoOn, setLogoOn] = useState(false);
  const [hireOn, setHireOn] = useState(false);
  const [menu, setMenu] = useState(false);
  const header = useRef<HTMLElement>(null);
  const logo = useScramble('aditya.mondal', logoOn);
  const hire = useScramble('Hire me', hireOn);

  // the menu closes on Escape, on a click outside the header, and when the screen grows past it
  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); };
    const onDown = (e: PointerEvent) => { if (!header.current?.contains(e.target as Node)) setMenu(false); };
    const wide = window.matchMedia('(min-width: 1280px)');
    const onWide = () => { if (wide.matches) setMenu(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    wide.addEventListener('change', onWide);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      wide.removeEventListener('change', onWide);
    };
  }, [menu]);

  const links = [
    { label: 'Experience', href: `${base}#experience` },
    { label: 'Skills', href: `${base}#skills` },
    { label: 'Projects', href: `${base}#projects` },
    { label: 'Wins', href: `${base}#wins` },
    { label: 'Process', href: `${base}#stack` },
    { label: 'Contact', href: `${base}#contact` },
  ];

  return (
    <header ref={header} className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:gap-6 md:h-20 md:px-10">
        <Link
          href={page === 'home' ? '#top' : '/'}
          aria-label="Aditya Mondal, home"
          onPointerEnter={() => setLogoOn(true)}
          onPointerLeave={() => setLogoOn(false)}
          className="flex min-h-11 min-w-0 items-center gap-2 sm:gap-3"
        >
          <LogoMark size={32} className="h-7 w-7 sm:h-8 sm:w-8" />
          {/* phones show just the mark, so GitHub fits in the header */}
          <span className="hidden sm:contents">
            <ScrambleText full="aditya.mondal" text={logo} className="font-pixel text-xl leading-none md:text-2xl" />
          </span>
        </Link>
        <nav aria-label="Primary" className="hidden items-center gap-0.5 font-mono text-xs uppercase tracking-[0.08em] xl:flex">
          {links.map((l) => <NavLink key={l.label} {...l} />)}
        </nav>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* on phones the theme and view switches move into the menu panel; GitHub stays */}
          <GithubButton className="flex" />
          <span className="hidden sm:contents">
            <ThemeToggle />
            <ModeToggle from="dither" />
          </span>
          <Link
            href={page === 'home' ? '#contact' : '/#contact'}
            aria-label="Hire me"
            data-hire
            onClick={() => setMenu(false)}
            onPointerEnter={() => setHireOn(true)}
            onPointerLeave={() => setHireOn(false)}
            className="flex h-11 items-center gap-2.5 border border-line bg-night px-3 text-[15px] font-medium text-snow transition-[transform,box-shadow] duration-150 sm:px-5"
            style={{ transform: hireOn ? 'translate(-3px,-3px)' : 'none', boxShadow: hireOn ? '3px 3px 0 var(--hire-shadow, var(--acc))' : 'none' }}
          >
            <span aria-hidden="true" className="hidden h-2 w-2 bg-acc sm:block" />
            <ScrambleText full="Hire me" text={hire} className="font-mono" />
          </Link>
          {/* below 1280px the section links live in a menu */}
          <button
            type="button"
            aria-label={menu ? 'Close menu' : 'Open menu'}
            aria-expanded={menu}
            aria-controls="site-menu"
            onClick={() => setMenu((m) => !m)}
            className={`flex ${BOX} xl:hidden`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" aria-hidden="true">
              {menu ? <path d="M5 5l14 14M19 5L5 19" /> : <path d="M3 6h18M3 12h18M3 18h18" />}
            </svg>
          </button>
        </div>
      </div>

      {menu && (
        <div id="site-menu" className="absolute inset-x-0 top-full border-b border-line bg-paper xl:hidden">
          <nav aria-label="Sections" className="mx-auto max-w-[1440px] px-4 pb-4 md:px-10">
            <ul className="grid grid-cols-1 sm:grid-cols-2">
              {links.map((l) => (
                <li key={l.label} className="border-b border-line">
                  <Link
                    href={l.href}
                    onClick={() => setMenu(false)}
                    className="flex h-14 items-center justify-between px-1 font-mono text-sm uppercase tracking-[0.08em] transition-colors hover:bg-acc hover:text-coal sm:px-3"
                  >
                    {l.label}
                    <span aria-hidden="true" className="text-muted-ink">→</span>
                  </Link>
                </li>
              ))}
            </ul>
            {/* phones: theme and view switches, which don't fit in the header there */}
            <div className="mt-4 flex items-center gap-2 sm:hidden">
              <ThemeToggle />
              <ModeToggle from="dither" />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
