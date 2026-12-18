'use client';

import { useEffect } from 'react';

/**
 * Glow Arrow cursor: a pixel arrow (a pixel hand on links) riding a soft accent orb with a 6-shade
 * dither trail. One fixed canvas overlay, pointer-events: none, driven by pointermove and a single rAF
 * loop that sleeps once the cursor settles. Active only on (hover: hover) and (pointer: fine); text
 * fields keep the system I-beam. Reduced motion: no lag and no trail.
 * Theme-aware: lime glow in dark, a darker olive in light (lime is unreadable on the paper).
 * Styles live in app/globals.css (html.cur-on, #site-cursor).
 */

type Sprite = { c: HTMLCanvasElement; w: number; h: number };
type Box = { x0: number; y0: number; x1: number; y1: number };

const ARROW = ['X', 'XX', 'XoX', 'XooX', 'XoooX', 'XooooX', 'XoooooX', 'XooooooX', 'XoooooooX', 'XooooooooX', 'XoooooXXXXX', 'XooXooX', 'XoX XooX', 'XX  XooX', 'X    XooX', '     XooX', '      XX'];
const HAND = ['    XX', '   XooX', '   XooX', '   XooX', '   XooXXX', '   XooXooXX', 'XX XooXooXoXX', 'XoXXooXooXooX', 'XooXoooooooooX', ' XoXoooooooooX', ' XoooooooooooX', '  XooooooooooX', '  XoooooooooX', '   XooooooooX', '   XoooooooX', '    XooooooX', '    XXXXXXXX'];
const TEXT_SEL = 'input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=""],[contenteditable=true]';
const LINK_SEL = 'a[href],button,[role=button],summary,select,label[for],input[type=button],input[type=submit],input[type=checkbox],input[type=radio]';

function hex2rgb(h: string): [number, number, number] {
  h = h.replace('#', '');
  if (h.length === 3) h = h.replace(/./g, '$&$&');
  const n = parseInt(h, 16);
  return isNaN(n) ? [197, 250, 110] : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number) {
  const x = hex2rgb(a), y = hex2rgb(b);
  return `rgb(${Math.round(x[0] + (y[0] - x[0]) * t)},${Math.round(x[1] + (y[1] - x[1]) * t)},${Math.round(x[2] + (y[2] - x[2]) * t)})`;
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export default function GlowArrowCursor() {
  useEffect(() => {
    const root = document.documentElement;
    const fineMQ = matchMedia('(hover: hover) and (pointer: fine)');
    const rmMQ = matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------- colours from theme (built once per theme change) ---------- */
    const C = { fg: '#ECEBE4', acc: '#C5FA6E', bg: '#141415' };
    let TRAIL: string[] = [], SPR: Record<string, Sprite> = {}, GLOW: HTMLCanvasElement | null = null;
    const readColors = () => {
      const cs = getComputedStyle(root);
      const light = root.getAttribute('data-theme') === 'light';
      const v = (n: string) => cs.getPropertyValue(n).trim();
      C.fg = v('--cur-fg') || v('--ink') || (light ? '#111110' : '#ECEBE4');
      C.bg = v('--cur-bg') || v('--paper') || (light ? '#F1F0EA' : '#141415');
      // lime is unreadable on the light paper: use a darker olive there unless overridden
      C.acc = v('--cur-accent') || (light ? '#6B8F12' : v('--acc') || '#C5FA6E');
      TRAIL = Array.from({ length: 6 }, (_, i) => mix(C.acc, C.bg, i / 6));
      SPR = {}; GLOW = null;
    };

    /* ---------- state ---------- */
    let cv: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null;
    let dpr = 1, W = 0, H = 0, raf = 0, on = false, sOp = '';
    const P = {
      x: -100, y: -100, sx: -100, sy: -100, vx: 0, vy: 0,
      kind: '' as '' | 'text' | 'link' | 'canvas', el: null as Element | null, down: 0, vis: false, r: 10,
      trail: [] as { x: number; y: number }[], kickT: 0,
    };

    // Dirty rectangle: only the area drawn last frame is cleared, not the whole full-screen canvas.
    const FULL = 'full' as const;
    let DB: Box | typeof FULL | null = FULL, NB: Box | null = null;
    const mark = (x: number, y: number, w: number, h: number) => {
      if (!NB) { NB = { x0: x, y0: y, x1: x + w, y1: y + h }; return; }
      if (x < NB.x0) NB.x0 = x; if (y < NB.y0) NB.y0 = y;
      if (x + w > NB.x1) NB.x1 = x + w; if (y + h > NB.y1) NB.y1 = y + h;
    };

    const resize = () => {
      if (!cv || !ctx) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = innerWidth; H = innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      SPR = {}; GLOW = null; DB = FULL;
    };
    const ensureCanvas = () => {
      if (cv) return;
      cv = document.createElement('canvas');
      cv.id = 'site-cursor';
      cv.setAttribute('aria-hidden', 'true');
      document.body.appendChild(cv);
      ctx = cv.getContext('2d');
      sOp = '';
      resize();
    };

    const classify = (t: EventTarget | null): { kind: typeof P.kind; el: Element | null } => {
      const e = t as Element | null;
      if (!e || !e.closest) return { kind: '', el: null };
      const tx = e.closest(TEXT_SEL);
      if (tx) return { kind: 'text', el: tx };
      const a = e.closest(LINK_SEL);
      if (a) return { kind: 'link', el: a };
      const c = e.closest('canvas');
      if (c && c !== cv) return { kind: 'canvas', el: c };
      return { kind: '', el: null };
    };

    /* ---------- drawing ---------- */
    const px = (x: number, y: number, s: number, col: string) => {
      x = Math.round(x); y = Math.round(y);
      ctx!.fillStyle = col; ctx!.fillRect(x, y, s, s); mark(x, y, s, s);
    };
    // Bitmaps are rendered once per (shape, colours, DPR) into a small canvas and stamped with drawImage.
    const bitmap = (rows: string[], x: number, y: number, s: number, fill: string, line: string) => {
      const key = (rows === ARROW ? 'a' : 'h') + s + fill + line;
      let sp = SPR[key];
      if (!sp) {
        const w = Math.max(...rows.map((r) => r.length)) * s, h = rows.length * s, c = document.createElement('canvas');
        c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
        const g = c.getContext('2d')!; g.scale(dpr, dpr);
        rows.forEach((row, j) => {
          for (let i = 0; i < row.length; i++) {
            const ch = row[i];
            if (ch === 'X') { g.fillStyle = line; g.fillRect(i * s, j * s, s, s); }
            else if (ch === 'o') { g.fillStyle = fill; g.fillRect(i * s, j * s, s, s); }
          }
        });
        sp = SPR[key] = { c, w, h };
      }
      x = Math.round(x); y = Math.round(y);
      ctx!.imageSmoothingEnabled = false;
      ctx!.drawImage(sp.c, x, y, sp.w, sp.h);
      mark(x, y, sp.w, sp.h);
    };
    // accent glow: radial halo at (cx, cy) radius R, plus a 6-shade dither trail offset by (ox, oy)
    const glowAt = (cx: number, cy: number, R: number, rm: boolean, ox: number, oy: number, size: number) => {
      if (!rm) {
        const n = P.trail.length;
        for (let i = n - 1; i >= 1; i--) {
          const p = P.trail[i], k = i / n, sh = Math.min(5, Math.floor(k * 6));
          const s = Math.max(2, Math.round((size * (1 - k)) / 2) * 2);
          px(Math.round((p.x + ox) / 2) * 2 - s / 2, Math.round((p.y + oy) / 2) * 2 - s / 2, s, TRAIL[sh]);
        }
      }
      // pre-rendered once per theme and scaled to R
      if (!GLOW) {
        GLOW = document.createElement('canvas'); GLOW.width = GLOW.height = 192;
        const gg = GLOW.getContext('2d')!, g = gg.createRadialGradient(96, 96, 0, 96, 96, 96), rgb = hex2rgb(C.acc).join(',');
        g.addColorStop(0, `rgba(${rgb},.5)`); g.addColorStop(0.45, `rgba(${rgb},.16)`); g.addColorStop(1, `rgba(${rgb},0)`);
        gg.fillStyle = g; gg.fillRect(0, 0, 192, 192);
      }
      ctx!.imageSmoothingEnabled = true;
      ctx!.drawImage(GLOW, cx - R, cy - R, R * 2, R * 2);
      mark(cx - R, cy - R, R * 2, R * 2);
    };
    const drawArrow = (rm: boolean) => {
      const s = 2, x = Math.round(P.x), y = Math.round(P.y);
      // No crosshair: over canvases/covers it stays the arrow, with a slightly bigger glow.
      const link = P.kind === 'link', cvs = P.kind === 'canvas';
      // the glow sits behind the body of the sprite (not the tip) and lags slightly behind it
      const ox = link ? 5 : 8, oy = link ? 16 : 13;
      const target = (link ? 38 : cvs ? 30 : 26) * (P.down ? 0.8 : 1);
      P.r = rm ? target : lerp(P.r, target, 0.2);
      glowAt(P.sx + ox, P.sy + oy, P.r, rm, ox, oy, link ? 8 : 6);
      if (link) bitmap(HAND, x - 4.5 * s, y, s, P.down ? C.acc : C.fg, C.bg);
      else bitmap(ARROW, x, y, s, P.down ? C.acc : C.fg, C.bg);
    };

    /* ---------- loop ---------- */
    const frame = () => {
      raf = 0;
      if (!on || !cv || !ctx) return;
      const rm = rmMQ.matches, k = rm ? 1 : 0.28;
      const nsx = lerp(P.sx, P.x, k), nsy = lerp(P.sy, P.y, k);
      P.vx = lerp(P.vx, nsx - P.sx, 0.5); P.vy = lerp(P.vy, nsy - P.sy, 0.5);
      P.sx = nsx; P.sy = nsy;
      if (!rm) { P.trail.unshift({ x: P.sx, y: P.sy }); if (P.trail.length > 16) P.trail.length = 16; }
      if (DB === FULL) ctx.clearRect(0, 0, W, H);
      else if (DB) {
        const x0 = Math.floor(DB.x0) - 2, y0 = Math.floor(DB.y0) - 2;
        ctx.clearRect(x0, y0, Math.ceil(DB.x1) + 2 - x0, Math.ceil(DB.y1) + 2 - y0);
      }
      NB = null;
      const show = P.vis && P.kind !== 'text';
      const op = show ? '1' : '0';
      if (op !== sOp) cv.style.opacity = sOp = op; // style writes only when it changes
      if (show) drawArrow(rm);
      DB = NB;
      const still = Math.abs(P.sx - P.x) < 0.1 && Math.abs(P.sy - P.y) < 0.1 && Math.abs(P.vx) < 0.05;
      // keep animating while the easing settles (~0.9s after the last input)
      if (!still || performance.now() - P.kickT < 900) raf = requestAnimationFrame(frame);
    };
    const kick = () => { P.kickT = performance.now(); if (on && !raf) raf = requestAnimationFrame(frame); };

    /* ---------- events ---------- */
    const onMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') { P.vis = false; kick(); return; }
      if (!P.vis) { P.sx = e.clientX; P.sy = e.clientY; P.trail.length = 0; }
      P.x = e.clientX; P.y = e.clientY; P.vis = true;
      const c = classify(e.target);
      if (c.el !== P.el) { P.kind = c.kind; P.el = c.el; }
      kick();
    };
    const onDown = (e: PointerEvent) => { if (e.pointerType === 'mouse') { P.down = 1; kick(); } };
    const onUp = () => { P.down = 0; kick(); };
    const onOut = (e: MouseEvent) => { if (!e.relatedTarget) { P.vis = false; kick(); } };
    const onScroll = () => {
      if (!P.vis) return;
      const c = classify(document.elementFromPoint(P.x, P.y));
      P.kind = c.kind; P.el = c.el; kick();
    };

    const enable = () => {
      if (on) return;
      on = true;
      ensureCanvas(); readColors();
      root.classList.add('cur-on');
      addEventListener('pointermove', onMove, { passive: true });
      addEventListener('pointerdown', onDown, { passive: true });
      addEventListener('pointerup', onUp, { passive: true });
      document.addEventListener('mouseout', onOut);
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('resize', resize);
      addEventListener('blur', onUp);
    };
    const disable = () => {
      if (!on) return;
      on = false;
      root.classList.remove('cur-on');
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerdown', onDown);
      removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseout', onOut);
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', resize);
      removeEventListener('blur', onUp);
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (cv) { cv.remove(); cv = null; ctx = null; }
      P.vis = false;
    };
    const apply = () => {
      if (fineMQ.matches) enable(); else disable();
      P.r = 10; P.trail.length = 0;
      kick();
    };

    const onTheme = () => { readColors(); kick(); };
    window.addEventListener('site-theme', onTheme);
    // the theme attribute can also change from another tab or the boot script
    const mo = new MutationObserver(onTheme);
    mo.observe(root, { attributes: true, attributeFilter: ['data-theme', 'style'] });
    fineMQ.addEventListener('change', apply);
    apply();

    return () => {
      window.removeEventListener('site-theme', onTheme);
      mo.disconnect();
      fineMQ.removeEventListener('change', apply);
      disable();
    };
  }, []);

  return null;
}
