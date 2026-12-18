'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

interface LenisProviderProps {
  children: React.ReactNode;
}

const LenisProvider = ({ children }: LenisProviderProps) => {
  useEffect(() => {
    // Lenis drives itself from a single rAF loop. Driving it from two clocks
    // (rAF + gsap.ticker) makes its frame delta jump around and the scroll stutter.
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      touchMultiplier: 2,
      autoRaf: true,
    });

    // Expose Lenis globally for components that scroll programmatically
    (window as Window & { lenis?: Lenis }).lenis = lenis;

    // In-page links (#skills, /#contact...) must scroll through Lenis. Left to the browser (or
    // Next's Link), the jump is cancelled by Lenis as soon as the page has been scrolled, because
    // Lenis keeps writing its own scroll position every frame. Capture phase, so this runs before
    // Next's Link, which then sees defaultPrevented and stays out of the way.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self')) return;
      const url = new URL(a.href, location.href);
      if (!url.hash || url.origin !== location.origin || url.pathname !== location.pathname) return;
      const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!el) return;
      e.preventDefault();
      const offset = -(parseFloat(getComputedStyle(el).scrollMarginTop) || 0); // honour scroll-mt-*
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      lenis.scrollTo(el, { offset, immediate: reduce, force: true });
      if (location.hash !== url.hash) history.pushState(null, '', url.hash);
      // keyboard and screen-reader users land on the section too
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    };
    document.addEventListener('click', onClick, true);

    return () => {
      document.removeEventListener('click', onClick, true);
      lenis.destroy();
      delete (window as Window & { lenis?: Lenis }).lenis;
    };
  }, []);

  return <>{children}</>;
};

export default LenisProvider;
