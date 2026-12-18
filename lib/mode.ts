// Shared by the server layout (boot script) and the client toggles.
export const MODE_KEY = 'site-mode';
// Bumped from 'site-theme' when dark became the default, so earlier saved light choices don't stick.
export const THEME_KEY = 'site-theme-v2';

/** Inline in <head> so the saved Simple/Dither choice applies before first paint (no flash). */
export const MODE_BOOT = `try{if(localStorage.getItem('${MODE_KEY}')==='simple')document.documentElement.dataset.mode='simple'}catch(e){}`;

/** Inline in <head>: dark by default, light only if the reader chose it. Runs before first paint. */
export const THEME_BOOT = `(function(){var t='dark';try{if(localStorage.getItem('${THEME_KEY}')==='light')t='light'}catch(e){}document.documentElement.setAttribute('data-theme',t)})()`;

export type SiteTheme = 'dark' | 'light';

export const getTheme = (): SiteTheme =>
  typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';

export function setTheme(t: SiteTheme) {
  const html = document.documentElement;
  try { localStorage.setItem(THEME_KEY, t); } catch { /* storage blocked: choice lasts this page only */ }
  if (getTheme() === t && html.hasAttribute('data-theme')) return;
  html.setAttribute('data-theme', t);
  window.dispatchEvent(new CustomEvent('site-theme', { detail: t }));
}
