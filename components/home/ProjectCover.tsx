'use client';

import { useEffect, useRef, useState } from 'react';
import { BAYER, INK, PAPER, THEME, glow, isDark, observeVisible, onTheme, prefersReducedMotion, rand, readAccent, type RGB } from '@/lib/dither';

export type CoverKind = 'money' | 'lern' | 'codz' | 'storz';

/** Pointer + click state handed to every cover (field units: x 0..aspect, y 0..1, both in cover heights). */
interface Input { on: boolean; x: number; y: number; ck: number; n: number; bug: number; node: number }
const IDLE: Input = { on: false, x: 0, y: 0, ck: 99, n: 0, bug: 6, node: -1 };

const h1 = (k: number) => Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1;
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* ---------- Dot cover (Moneysense) ----------
 * The field returns 1 = ink, ~0.5 = accent, 0 = paper; each pixel is Bayer-dithered into those three tones. */

/** Moneysense: a company's revenue by year + a fair-value line. Play: point at a bar to inspect that year, click to load another stock. */
function money(x: number, y: number, t: number, p: number, ar: number, I: Input) {
  const reg = I.n ? Math.min(1, I.ck * 0.8) : 1, pp = Math.min(p, reg);
  const u = x / ar, g = 0.25 + 0.75 * pp;
  const base = 0.84, n = 12, left = 0.07, right = 0.93, span = (right - left) / n;
  if (Math.abs(y - base) < 0.006 && u > left - 0.01 && u < right) return 1;
  const sh = Math.max(0, t - 2.2) * 0.45 + I.n * 3, shI = Math.floor(sh), shF = sh - shI;
  const uu = u + shF * span;
  const hh = (K: number) => 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(K * 0.45)) + 0.18 * h1(K);
  const grow = (i: number) => Math.max(0, Math.min(1, g * 1.7 - i * 0.055));
  const lineT = Math.max(0, Math.min(1, (pp - 0.35) / 0.6));
  if (I.on) {
    const cu = I.x / ar, iu = Math.floor((cu + shF * span - left) / span);
    if (cu > left && cu < right && iu >= 0 && iu <= n) {
      const topY = base - hh(iu + shI) * grow(Math.min(n - 1, iu));
      if (Math.abs(u - cu) < 0.0035 && y < base && y > 0.05) return Math.floor(y * 90) % 2 === 0 ? 1 : 0;
      if (Math.abs(y - topY) < 0.005 && u > left && u < cu) return Math.floor(x * 110) % 2 === 0 ? 0.9 : 0;
      const fri = (uu - left) / span, ii = Math.floor(fri), ffr = fri - ii;
      if (ii === iu && ffr > 0.12 && ffr < 0.88 && y < base && y > topY) return 1;
    }
  }
  if (u > left && u < right && u < left + (right - left) * lineT) {
    const k = (uu - left) / span - 0.5, k0 = Math.floor(k), a = k - k0;
    const avg = (K: number) => (hh(K - 1) + hh(K) + hh(K + 1)) / 3;
    const i0 = Math.max(0, Math.min(n - 1, k0));
    const ly = base - (avg(k0 + shI) * grow(i0) * (1 - a) + avg(k0 + 1 + shI) * grow(Math.min(n - 1, i0 + 1)) * a) - 0.08;
    if (Math.abs(y - ly) < 0.011) return 1;
    if (p > 0.99 && Math.abs(u - (left + (right - left) * ((t * 0.18) % 1))) < 0.004 && y < base) return Math.floor(y * 60) % 2 === 0 ? 1 : 0;
  }
  if (u > left && u < right) {
    const i = Math.floor((uu - left) / span), fr = (uu - left) / span - i;
    if (fr > 0.18 && fr < 0.82 && i >= 0 && i <= n) {
      const h = hh(i + shI) * grow(Math.min(n - 1, i));
      if (y < base && y > base - h) return 0.3 + (0.55 * (base - y)) / Math.max(h, 0.001);
    }
  }
  if ((y * 5) % 1 < 0.02 && y < base) return 0.12;
  return 0;
}

/**
 * Where Codz's review line is (`scan`, 0 = top of the file, >1 = done), which row holds the bug,
 * and which file is showing. Shared by the drawing and the step strip.
 */
function codzState(t: number, p: number, I: Input) {
  const live = p >= 0.999 && t > 2.6;
  const cyc = live ? (t - 2.6) * 0.3 : 0;
  let ci = Math.floor(cyc / 1.4);
  let scan = live ? cyc % 1.4 : p * 1.12;
  let bugRow = live ? 2 + ((ci * 5 + 3) % 10) : 6;
  if (I.n > 0) {
    bugRow = I.bug; ci += I.n * 3;
    // a freshly planted bug restarts the review from the top: ~0.5s to see the bug, then sweep down
    const sweep = I.ck * 0.3 - 0.15;
    if (sweep < 1.4) scan = Math.max(0, sweep);
  }
  // pointing at the file drives the review line yourself
  if (I.on) scan = Math.max(0, Math.min(1.2, (I.y - 0.06) / 0.88));
  return { scan, bugRow, ci };
}

// The 12 ring positions never change, so their trig is done once.
const STORZ_N = 12;
const RING_COS = Array.from({ length: STORZ_N }, (_, j) => Math.cos((j / STORZ_N) * Math.PI * 2 - Math.PI / 2));
const RING_SIN = Array.from({ length: STORZ_N }, (_, j) => Math.sin((j / STORZ_N) * Math.PI * 2 - Math.PI / 2));

/** Storz's progress with a "Re-shard" click folded in: collapse back to one file (0.5s), then re-split (2.3s). */
function storzP(p: number, I: Input) {
  if (I.n > 0 && I.ck < 2.8) p = Math.min(p, I.ck < 0.5 ? 1 - I.ck / 0.5 : (I.ck - 0.5) / 2.3);
  return p;
}
const easeIO = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);

/* ---------- Glyph covers (Lern, Codz, Storz) ----------
 * Bars of dithered dots can't say "text" or "code", so these render real monospace characters
 * over a Bayer dot-dither layer: scramble-decode fronts, lime dot bands (after ditther.com). */

/** Palette for the glyph covers (see setGlyphPal in the component) plus the reusable dot buffer. */
interface GlyphPal {
  st: DBuf | null; cell: number;
  ink: RGB; paper: RGB; acc: RGB; hi: RGB; dot: RGB; onHi: RGB; tagBg: RGB; tagFg: RGB;
}
type GlyphFn = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number, p: number, I: Input, C: GlyphPal) => void;

const NOISE = '!<>-_/[]{}=+*^?#%@$&';
const noiseCh = (k: number) => NOISE.charAt(Math.floor(h1(k + 0.5) * NOISE.length));
const rgba = (c: RGB, a: number) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
// Geist Mono's family as next/font registered it; read from --font-geist-mono when the cover mounts.
let MONO = '"Geist Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const mono = (px: number, wt = 400) => `${wt} ${px.toFixed(1)}px ${MONO}`;
const fit = (s: string, n: number) => (s.length <= n ? s : n <= 1 ? '' : s.slice(0, n - 1) + '…');
const rep = (ch: string, n: number) => ch.repeat(Math.max(0, n));

/* Dot-dither layer (after ditther.com): shapes write a value into a low-res buffer
 * (0 = paper, 0.5 = solid lime, 1 = ink), then an 8x8 Bayer matrix turns it into crisp
 * paper / lime / ink dots. Text is drawn on top afterwards, so it stays sharp. */
interface DBuf { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; img: ImageData; v: Float32Array; W: number; H: number; sx: number; sy: number }
function dbuf(C: GlyphPal, w: number, h: number): DBuf {
  const cell = C.cell || 2, W = Math.max(1, Math.round(w / cell)), H = Math.max(1, Math.round(h / cell));
  let S = C.st;
  if (!S || S.W !== W || S.H !== H) {
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const cx = cv.getContext('2d')!;
    S = C.st = { cv, cx, img: cx.createImageData(W, H), v: new Float32Array(W * H), W, H, sx: 1, sy: 1 };
  }
  S.v.fill(0); S.sx = w / W; S.sy = h / H;
  return S;
}
/** f is a constant or f(x, y) in CSS px; the buffer keeps the max of overlapping shapes. */
function dshape(S: DBuf, x0: number, y0: number, x1: number, y1: number, f: number | ((x: number, y: number) => number)) {
  const i0 = Math.max(0, Math.floor(x0 / S.sx)), i1 = Math.min(S.W, Math.ceil(x1 / S.sx));
  const j0 = Math.max(0, Math.floor(y0 / S.sy)), j1 = Math.min(S.H, Math.ceil(y1 / S.sy));
  const v = S.v;
  for (let j = j0; j < j1; j++) {
    const y = (j + 0.5) * S.sy, o = j * S.W;
    for (let i = i0; i < i1; i++) {
      const val = typeof f === 'number' ? f : f((i + 0.5) * S.sx, y);
      if (val > v[o + i]) v[o + i] = val;
    }
  }
}
/** lo (optional, light theme only): sparse dots from values in [lo.t, 0.5) are drawn in lo.c instead of
 * lime, since sparse lime dots vanish on the cream paper. */
function dflush(ctx: CanvasRenderingContext2D, S: DBuf, w: number, h: number, C: GlyphPal, lo?: { c: RGB; t: number } | null) {
  const d = S.img.data, v = S.v, hi = C.hi, ink = C.dot || C.paper, W = S.W;
  for (let j = 0; j < S.H; j++) {
    const br = BAYER[j & 7];
    for (let i = 0; i < W; i++) {
      const k = j * W + i, val = v[k], o = k * 4;
      const q = val <= 0 ? 0 : Math.floor(val * 2 + br[i & 7]);
      if (q <= 0) { d[o + 3] = 0; continue; }
      const c = q === 1 ? (lo && val >= lo.t && val < 0.5 ? lo.c : hi) : ink;
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  S.cx.putImageData(glow(S.img, { band: true }), 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(S.cv, 0, 0, w, h); ctx.restore();
}
/** Slow drifting blobs of sparse lime dots for the background. Dark mode: none (glowing blobs compete with the text). */
function plasma(x: number, y: number, t: number) {
  if (isDark()) return 0;
  const s = Math.sin(x * 0.018 + t * 0.5) + Math.sin(y * 0.023 - t * 0.4) + Math.sin((x + y) * 0.011 + t * 0.3);
  return s > 1.6 ? Math.min(1, (s - 1.6) / 1.4) * 0.16 : 0;
}

const TOPICS = [
  { q: 'how do black holes form?', t: 'Black holes, start to finish', ch: ['Stars and gravity', 'When fusion runs out', 'The collapse', 'The event horizon', 'Hawking radiation', 'Quiz · 8 questions'] },
  { q: 'teach me react hooks', t: 'React hooks in a weekend', ch: ['Why hooks exist', 'useState', 'useEffect', 'Custom hooks', 'Common mistakes', 'Build · a todo app'] },
  { q: 'explain compound interest', t: 'Compound interest, simply', ch: ['Simple vs compound', 'The rule of 72', 'Time beats rate', 'Fees and drag', 'Real examples', 'Quiz · 6 questions'] },
  { q: 'the french revolution', t: 'The French Revolution', ch: ['1789 · the spark', 'The Estates-General', 'The Terror', 'Napoleon rises', 'What it changed', 'Quiz · 10 questions'] },
  { q: 'how do neural nets learn?', t: 'Neural networks from zero', ch: ['A single neuron', 'Layers', 'Loss', 'Backpropagation', 'Training a model', 'Build · a digit reader'] },
];

/** Lern, as glyphs: a typed prompt, a course outline decoding line by line, a dot-dithered lesson planet. */
const glyphLern: GlyphFn = (ctx, w, h, t, p, I, C) => {
  const ar = w / h, live = p >= 0.999 && t > 2.6;
  let cyc = live ? (t - 2.6) * 0.2 : 0, ci = Math.floor(cyc / 1.25), prog = live ? Math.min(1, cyc % 1.25) : p, qType = 1;
  if (I.n > 0) { cyc = I.ck * 0.2; ci = I.n * 7 + Math.floor(cyc / 1.25); prog = Math.min(1, cyc % 1.25); qType = Math.min(1, I.ck * 1.6); }
  const topic = TOPICS[ci % TOPICS.length], tick = Math.floor(t * 24);

  ctx.fillStyle = rgba(C.ink, 1); ctx.fillRect(0, 0, w, h);
  const fs = Math.max(10, Math.min(14, h * 0.037));
  ctx.font = mono(fs); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const cw = ctx.measureText('M').width;
  const bx = 0.06 * w, by = 0.1 * h, bw = 0.88 * w, bh = 0.12 * h, ty = by + bh / 2, tx = bx + cw * 1.2;

  // ---- pass 1: dither shapes ----
  const S = dbuf(C, w, h);
  dshape(S, 0, 0, w, h, (x, y) => (x > bx && x < bx + bw && y > by && y < by + bh ? 0 : plasma(x, y, t)));

  // course outline geometry (lime marker bands fade out in dots)
  const maxL = Math.max(4, Math.floor((0.56 * w) / cw)), x0 = 0.06 * w;
  const L: { line: string; lp: number; n: number; cy: number; done: string }[] = [];
  let hov = -1;
  if (I.on && I.x / ar < 0.62) for (let i = 0; i < 7; i++) { const hy = 0.32 + i * 0.075; if (I.y >= hy - 0.02 && I.y < hy + 0.055) hov = i; }
  for (let i = 0; i < 7; i++) {
    const line = fit(i === 0 ? topic.t : '0' + i + '  ' + topic.ch[i - 1], maxL);
    const lp = clamp01((prog - 0.12) * 9 - i), n = Math.floor(line.length * lp);
    const cy = (0.32 + i * 0.075 + 0.016) * h;
    const done = line.slice(0, lp < 1 ? Math.max(0, n - 2) : n);
    L.push({ line, lp, n, cy, done });
    if (n === 0) continue;
    if (i === hov || i === 0) {
      const xa = x0 - cw * 0.5, xe = xa + (i === hov ? n + 1 : done.length + 1) * cw, fd = cw * 2.5;
      dshape(S, xa, cy - fs * 0.75, xe + fd, cy + fs * 0.75, (x) => (x <= xe ? 0.5 : 0.5 * (1 - (x - xe) / fd)));
    }
    if (lp < 1) for (let k = done.length; k < Math.min(line.length, n + 3); k++) {
      if (line.charAt(k) === ' ') continue;
      dshape(S, x0 + k * cw, cy - fs * 0.6, x0 + (k + 1) * cw, cy + fs * 0.6, k < n ? 0.62 : 0.28);
    }
  }

  // the lesson: a rotating planet in lime dots, rendered top to bottom as the course writes.
  // Lit side = solid lime, shadow = sparse lime; ink only speckles the land, so it never goes black.
  const rx0 = 0.66 * w, rx1 = 0.94 * w, ry0 = 0.32 * h, ry1 = 0.8 * h;
  const edge = ry0 + (ry1 - ry0) * clamp01((prog - 0.3) / 0.6);
  const cx = (rx0 + rx1) / 2, cyy = (ry0 + ry1) / 2 - (ry1 - ry0) * 0.04, R = Math.min(rx1 - rx0, ry1 - ry0) * 0.4;
  const la = t * 0.7 + ci;
  let Lx = Math.cos(la) * 0.8, Ly = -0.45, Lz = Math.sin(la) * 0.8 + 0.5;
  const Ln = Math.hypot(Lx, Ly, Lz);
  Lx /= Ln; Ly /= Ln; Lz /= Ln;
  if (edge > ry0 + 1) {
    const shY = cyy + R * 1.12, shR = R * 0.8;
    dshape(S, rx0, ry0, rx1, Math.min(ry1, edge), (x, y) => {
      const dx = (x - cx) / R, dy = (y - cyy) / R, d2 = dx * dx + dy * dy;
      if (d2 > 1) {
        const ex = (x - cx) / shR, ey = (y - shY) / (R * 0.11), e2 = ex * ex + ey * ey;
        const sh = e2 < 1 ? 0.3 * (1 - e2) : 0;
        const dd = Math.sqrt(d2);
        if (dd > 1.32) return sh;
        const hv = (1.32 - dd) / 0.32;
        return Math.max(sh, 0.2 * hv * hv);
      }
      const z = Math.sqrt(1 - d2), b = Math.max(0, dx * Lx + dy * Ly + z * Lz);
      const lon = Math.atan2(dx, z) + t * 0.6 + ci * 1.7;
      const land = 0.5 + 0.5 * Math.sin(lon * 3 + Math.sin(dy * 4 + ci) * 1.3) * Math.cos(dy * 4.5 + Math.sin(lon * 2) * 0.8);
      let v = 0.08 + 0.42 * b;
      if (land > 0.62) v += 0.16 * ((land - 0.62) / 0.38) * (0.4 + b);
      return Math.min(0.66, v);
    });
    // glitchy dither row at the render-in edge
    if (prog < 0.9) dshape(S, rx0, edge - 4, rx1, edge + 2, (x) => 0.2 + 0.4 * h1(Math.floor(x / 3) + tick));
  }

  // progress cells
  const yb = 0.8925 * h, nb = Math.max(4, Math.floor((0.88 * w) / cw) - 6), f = Math.round(nb * prog);
  for (let k = 0; k < f; k++) dshape(S, x0 + k * cw + 1, yb - fs * 0.35, x0 + (k + 1) * cw - 1, yb + fs * 0.35, k === f - 1 && prog < 1 ? 0.95 : 0.6);

  dflush(ctx, S, w, h, C);

  // ---- pass 2: crisp text on top ----
  ctx.strokeStyle = rgba(C.paper, 0.3); ctx.lineWidth = 1;
  ctx.strokeRect(Math.round(bx) + 0.5, Math.round(by) + 0.5, Math.round(bw) - 1, Math.round(bh) - 1);
  const typ = Math.min(qType, clamp01(prog / 0.12));
  const qs = fit(topic.q.slice(0, Math.floor(topic.q.length * typ)), Math.max(4, Math.floor(bw / cw) - 6));
  ctx.fillStyle = rgba(C.acc, 1); ctx.fillText('>', tx, ty);
  ctx.fillStyle = rgba(C.paper, 0.95); ctx.fillText(qs, tx + cw * 2, ty);
  if (typ < 1 || Math.floor(t * 2) % 2 === 0) {
    ctx.fillStyle = rgba(C.acc, 1);
    ctx.fillRect(Math.round(tx + cw * (2 + qs.length) + 1), Math.round(ty - fs * 0.55), Math.max(2, Math.round(cw * 0.6)), Math.round(fs * 1.1));
  }

  for (let i = 0; i < 7; i++) {
    const o = L[i];
    if (o.n === 0) { ctx.fillStyle = rgba(C.paper, 0.14); ctx.fillText(rep('·', Math.round(o.line.length * 0.8)), x0, o.cy); continue; }
    ctx.font = mono(fs, i === 0 ? 600 : 400);
    const onBand = i === hov || i === 0; // these rows sit on a lime marker band
    ctx.fillStyle = onBand ? rgba(C.onHi, 1) : rgba(C.paper, 0.82);
    ctx.fillText(o.done, x0, o.cy);
    ctx.font = mono(fs);
    if (o.lp < 1) for (let k = o.done.length; k < Math.min(o.line.length, o.n + 3); k++) {
      if (o.line.charAt(k) === ' ') continue;
      ctx.fillStyle = k < o.n ? rgba(onBand ? C.onHi : C.paper, 1) : rgba(C.acc, 0.6);
      ctx.fillText(noiseCh(i * 131 + k * 7 + tick), x0 + k * cw, o.cy);
    }
  }

  ctx.strokeStyle = rgba(C.paper, 0.16);
  ctx.strokeRect(Math.round(rx0) + 0.5, Math.round(ry0) + 0.5, Math.round(rx1 - rx0) - 1, Math.round(ry1 - ry0) - 1);

  ctx.fillStyle = rgba(C.paper, 0.12);
  for (let k = f; k < nb; k++) ctx.fillRect(Math.round(x0 + k * cw + 1), Math.round(yb - fs * 0.35), Math.max(1, Math.round(cw - 2)), Math.round(fs * 0.7));
  ctx.fillStyle = rgba(C.paper, 0.75); ctx.fillText(Math.round(prog * 100) + '%', x0 + (nb + 1) * cw, yb);
};

const FILES = [
  ["import { db } from './db'",
    'export async function checkout(id) {',
    '  const cart = await db.cart.get(id)',
    "  if (!cart) throw new Error('no cart')",
    '  let total = 0',
    '  for (const item of cart.items) {',
    '    total += item.price * item.qty',
    '  }',
    '  const tax = total * 0.2',
    '  await db.orders.add({ id, total })',
    '  await db.cart.clear(id)',
    '  return { total: total + tax }',
    '}'],
  ["import { verify, sign } from './crypto'",
    'export async function login(email, pw) {',
    '  const user = await findUser(email)',
    '  if (!user) return null',
    '  const ok = await verify(pw, user.hash)',
    "  if (!ok) throw new Error('bad password')",
    '  const token = sign({ id: user.id })',
    "  setCookie('session', token, {",
    '    httpOnly: true,',
    '    maxAge: 60 * 60 * 24',
    '  })',
    '  return { user, token }',
    '}'],
  ['export function rank(posts, now) {',
    '  const fresh = posts.filter(p => p.live)',
    '  return fresh',
    '    .map(p => ({ ...p, score: score(p, now) }))',
    '    .sort((a, b) => b.score - a.score)',
    '    .slice(0, 20)',
    '}',
    'function score(p, now) {',
    '  const age = (now - p.at) / 3600',
    '  const votes = p.up - p.down',
    '  return votes / Math.pow(age + 2, 1.5)',
    '}',
    '// ranked like a news feed'],
];
const TOK = /(\/\/.*$)|('[^']*')|\b(import|export|from|async|await|function|const|let|return|if|throw|new|for|of)\b/g;

/** One line of code with simple highlighting: keywords in the accent, strings bright, comments faint. */
function drawCode(ctx: CanvasRenderingContext2D, s: string, x0: number, cy: number, cw: number, C: GlyphPal, a: number) {
  let last = 0, m: RegExpExecArray | null;
  TOK.lastIndex = 0;
  while ((m = TOK.exec(s))) {
    if (m.index > last) { ctx.fillStyle = rgba(C.paper, 0.7 * a); ctx.fillText(s.slice(last, m.index), x0 + last * cw, cy); }
    ctx.fillStyle = m[1] ? rgba(C.paper, 0.38 * a) : m[2] ? rgba(C.paper, a) : rgba(C.acc, a);
    ctx.fillText(m[0], x0 + m.index * cw, cy);
    last = TOK.lastIndex;
  }
  if (last < s.length) { ctx.fillStyle = rgba(C.paper, 0.7 * a); ctx.fillText(s.slice(last), x0 + last * cw, cy); }
}

/** Codz, as glyphs: a real file under review. The bug row glitches; the scan line decodes and fixes it. */
const glyphCodz: GlyphFn = (ctx, w, h, t, p, I, C) => {
  const { scan, bugRow, ci } = codzState(t, p, I);
  const lines = FILES[ci % FILES.length], rows = 13, rh = (0.88 * h) / rows;
  ctx.fillStyle = rgba(C.ink, 1); ctx.fillRect(0, 0, w, h);
  const fs = Math.max(9.5, Math.min(13.5, rh * 0.56));
  ctx.font = mono(fs); ctx.textBaseline = 'middle';
  const cw = ctx.measureText('M').width;
  const x0 = Math.max(0.09 * w, cw * 4.2), maxL = Math.max(4, Math.floor((0.96 * w - x0) / cw));
  const scanY = (0.06 + scan * 0.88) * h, showScan = scan > 0.005 && scan < 1.0, tick = Math.floor(t * 14);

  // ---- pass 1: dither shapes ----
  const S = dbuf(C, w, h);
  const RW: { y0: number; cy: number; src: string; fixed: boolean; bad: number[] | null; dec: number[] | null; ck: number; flick: number }[] = [];
  dshape(S, 0, 0, w, h, (x, y) => plasma(x, y, t) * 0.8);
  // the reviewed area keeps a lime wash that thins out into dots
  if (showScan) {
    const wy = scanY - rh * 3;
    dshape(S, 0, wy, w, scanY, (x, y) => 0.5 * Math.pow(clamp01((y - wy) / (rh * 3)), 1.4));
  }
  for (let r = 0; r < rows; r++) {
    const y0 = 0.06 * h + r * rh, cy = y0 + rh / 2;
    const fixed = (r === bugRow ? r + 1 : r + 0.5) / rows < scan;
    const src = fit(lines[r], maxL);
    const row = { y0, cy, src, fixed, bad: null as number[] | null, dec: null as number[] | null, ck: 0, flick: -1 };
    RW.push(row);
    if (r === bugRow && !fixed) {
      dshape(S, 0, y0 + 1, w, y0 + rh - 1, (x) => 0.14 + 0.1 * Math.sin(x * 0.25 - t * 9));
      const flick = Math.floor(h1(tick + r) * src.length), bad: number[] = [];
      for (let k = 0; k < src.length; k++) {
        if (src.charAt(k) === ' ') continue;
        if (k === flick || h1(k * 7.3 + ci * 3 + r) < 0.12) {
          bad.push(k);
          dshape(S, x0 + k * cw, cy - fs * 0.6, x0 + (k + 1) * cw, cy + fs * 0.6, 0.92);
        }
      }
      row.bad = bad; row.flick = flick;
    } else if (r === bugRow) {
      const ck = clamp01((scan - (r + 1) / rows) * 6);
      row.ck = ck;
      dshape(S, 0, y0 + 1, w, y0 + rh - 1, (x) => 0.5 * clamp01(ck * 2.4 - (x / w) * 1.2));
    } else if (showScan) {
      const dd = Math.abs(cy - scanY);
      if (dd < rh * 1.1) {
        const pr = (1 - dd / (rh * 1.1)) * 0.45, dec: number[] = [];
        for (let k = 0; k < src.length; k++) {
          if (src.charAt(k) === ' ' || h1(r * 53 + k * 11 + tick) > pr) continue;
          dec.push(k);
          dshape(S, x0 + k * cw, cy - fs * 0.6, x0 + (k + 1) * cw, cy + fs * 0.6, 0.42);
        }
        row.dec = dec;
      }
    }
  }
  dflush(ctx, S, w, h, C);

  // ---- pass 2: crisp code on top ----
  for (let r = 0; r < rows; r++) {
    const o = RW[r];
    ctx.textAlign = 'right';
    ctx.fillStyle = rgba(r === bugRow ? C.acc : C.paper, r === bugRow ? 0.9 : 0.22);
    ctx.fillText(r === bugRow ? (o.fixed ? '✓' : '!') : String(r + 1), x0 - cw * 1.4, o.cy);
    ctx.textAlign = 'left';

    if (r === bugRow && !o.fixed) {
      const bad = o.bad ?? [];
      for (let k = 0; k < o.src.length; k++) {
        const ch = o.src.charAt(k);
        if (ch === ' ') continue;
        if (bad.includes(k)) { ctx.fillStyle = rgba(C.hi, 1); ctx.fillText(noiseCh(k * 13 + tick * (k === o.flick ? 1 : 0)), x0 + k * cw, o.cy); }
        else { ctx.fillStyle = rgba(C.paper, 0.9); ctx.fillText(ch, x0 + k * cw, o.cy); }
      }
      // squiggle under the broken line
      const sy = o.cy + fs * 0.72, ex = x0 + o.src.length * cw;
      ctx.strokeStyle = rgba(C.paper, 1); ctx.lineWidth = 1.4; ctx.beginPath();
      for (let sx = x0; sx <= ex; sx += 1.5) {
        const yy = sy + Math.sin((sx - x0) * 0.9 + t * 8) * 1.4;
        if (sx === x0) ctx.moveTo(sx, yy); else ctx.lineTo(sx, yy);
      }
      ctx.stroke();
      continue;
    }
    if (r === bugRow && o.fixed) {
      // text sitting on the lime band is dark; text ahead of the wipe keeps the normal colour
      const bandX = Math.max(0, Math.min(w, (w * (o.ck * 2.4 - 0.3)) / 1.2));
      ctx.font = mono(fs, 600);
      ctx.save(); ctx.beginPath(); ctx.rect(bandX, o.y0, w - bandX, rh); ctx.clip();
      ctx.fillStyle = rgba(C.paper, 1); ctx.fillText(o.src, x0, o.cy);
      ctx.restore();
      if (bandX > 0) {
        ctx.save(); ctx.beginPath(); ctx.rect(0, o.y0, bandX, rh); ctx.clip();
        ctx.fillStyle = rgba(C.onHi, 1); ctx.fillText(o.src, x0, o.cy);
        ctx.textAlign = 'right'; ctx.fillText('✓', x0 - cw * 1.4, o.cy); ctx.textAlign = 'left';
        ctx.restore();
      }
      ctx.font = mono(fs);
      const tagTxt = 'fixed'.slice(0, Math.ceil(o.ck * 5));
      if (tagTxt && x0 + (o.src.length + 3) * cw + 6 * cw < w) {
        const tx = w - cw * 7.5;
        ctx.fillStyle = rgba(C.tagBg, 1); ctx.fillRect(Math.round(tx - cw * 0.5), Math.round(o.cy - fs * 0.6), Math.round(cw * 6), Math.round(fs * 1.2));
        ctx.fillStyle = rgba(C.tagFg, 1); ctx.fillText(tagTxt, tx, o.cy);
      }
      continue;
    }
    if (o.dec) {
      // decoding cells show a noise glyph instead of the real character
      const s2 = o.src.split('');
      for (const k of o.dec) s2[k] = ' ';
      drawCode(ctx, s2.join(''), x0, o.cy, cw, C, o.fixed ? 1 : 0.4);
      ctx.fillStyle = rgba(C.paper, 1);
      for (const k of o.dec) ctx.fillText(noiseCh(r * 31 + k * 5 + tick), x0 + k * cw, o.cy);
    } else drawCode(ctx, o.src, x0, o.cy, cw, C, o.fixed ? 1 : 0.4);
  }
  if (showScan) {
    ctx.fillStyle = rgba(C.paper, 1); ctx.fillRect(0, Math.round(scanY) - 1, w, 2);
    ctx.beginPath(); ctx.moveTo(0, scanY - 5); ctx.lineTo(6, scanY); ctx.lineTo(0, scanY + 5); ctx.fill();
  }
};

const STORZ_DOC = ['q3-report.pdf', 'Board update · Q3', 'revenue    $4.2M', 'burn       $310k', 'runway     18 mo', 'new hires      6', 'churn       1.9%', 'CONFIDENTIAL'];
const STORZ_REG = ['fra', 'sfo', 'sin', 'nyc', 'lon', 'tok', 'syd', 'ams', 'sao', 'tor', 'blr', 'jnb'];
const HEX = '0123456789abcdef', B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const cid = (k: number, len: number) => { let s = 'Qm'; for (let i = 0; i < len; i++) s += B58.charAt(Math.floor(h1(k * 7.31 + i * 1.97) * B58.length)); return s; };
const pad2 = (v: number) => (v < 10 ? '0' + v : '' + v);
// light theme: the ring's sparse dots (dotted links, empty-node outlines, glow, trails) go this dark grey,
// since sparse lime dots vanish on the cream paper; the faint background plasma (< 0.18) stays lime
const STORZ_LIGHT_DOTS: { c: RGB; t: number } = { c: [58, 57, 52], t: 0.18 }; // #3A3934

/** Storz, as glyphs: a real file encrypts into hex, breaks into 12 shards, and each flies to a node on a ring.
 * Live: packets circle the ring and one node at a time proves it still holds its shard. Point at a node to read it. */
const glyphStorz: GlyphFn = (ctx, w, h, t, p, I, C) => {
  p = storzP(p, I);
  const n = STORZ_N;
  const front = clamp01((p - 0.2) / 0.22); // encryption wipe 0.20 -> 0.42
  const sp = easeIO((p - 0.42) / 0.13); // file breaks into tiles 0.42 -> 0.55
  const ringA = clamp01((p - 0.32) / 0.25); // the ring of nodes appears while it encrypts
  const live = p >= 0.999, tick = Math.floor(t * 14);
  // during a re-shard's collapse the old shards fly home to their old nodes, then the new layout splits out
  const nn = I.n > 0 && I.ck < 0.5 ? I.n - 1 : I.n;

  ctx.fillStyle = rgba(C.ink, 1); ctx.fillRect(0, 0, w, h);
  const fs = Math.max(9.5, Math.min(13, h * 0.034));
  ctx.font = mono(fs); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  const cw = ctx.measureText('M').width, lh = fs * 1.5;

  // ring of nodes
  const cx = w / 2, cy = h / 2, rx = Math.max(w * 0.26, w * 0.4 - cw * 2), ry = h * 0.36;
  const rN = Math.max(6, Math.min(12, h * 0.03));
  const NX = RING_COS.map((c) => cx + c * rx), NY = RING_SIN.map((s) => cy + s * ry);

  // the file card: 3 x 4 tiles become the 12 shards
  const COLS = 18, ROWS = STORZ_DOC.length;
  const cardW = (COLS + 2) * cw, cardH = ROWS * lh + lh * 0.6, cl = cx - cardW / 2, ct = cy - cardH / 2;
  // tiles are cut on character/row boundaries (6 chars x 2 rows), so no glyph is ever sliced in half
  const tw = 6 * cw, th = 2 * lh, tx0 = cl + cw, ty0 = ct + lh * 0.3, F = front * (COLS + ROWS * 0.6 + 3);

  // per row: [0,a) cipher, [a,b) scrambling, [b,len) plain text
  const RW: { src: string; a: number; b: number; cip: string; scr: string; y: number }[] = [];
  for (let r = 0; r < ROWS; r++) {
    const src = STORZ_DOC[r];
    let a = 0, b = 0, cip = '', scr = '';
    for (let k = 0; k < src.length; k++) { const e = F - (k + r * 0.6); if (e >= 3) a = k + 1; if (e > 0) b = k + 1; }
    for (let k = 0; k < src.length; k++) {
      cip += src.charAt(k) === ' ' ? ' ' : HEX.charAt(Math.floor(h1(r * 97 + k * 13 + nn * 31) * 16));
      scr += src.charAt(k) === ' ' ? ' ' : noiseCh(r * 131 + k * 7 + tick);
    }
    RW.push({ src, a, b, cip, scr, y: ct + lh * 0.8 + r * lh });
  }

  // shards: tiles are routed to nodes in the same clockwise order they sit in the card, so no two
  // paths cross; arrivals sweep clockwise round the ring. A re-shard rotates the whole mapping by one.
  const TA: number[] = [], ord: number[] = [];
  for (let k = 0; k < n; k++) {
    const gx0 = tx0 + ((k % 3) + 0.5) * tw - cx, gy0 = ty0 + (Math.floor(k / 3) + 0.5) * th - cy;
    TA.push(Math.atan2(gy0 / ry, gx0 / rx) + k * 1e-4); ord.push(k);
  }
  ord.sort((a, b) => TA[a] - TA[b]);
  let off = 0, bestE = 1e9;
  for (let j = 0; j < n; j++) { // rotation that best lines tiles up with nodes
    let err = 0;
    for (let i = 0; i < n; i++) {
      let da = Math.atan2(RING_SIN[(i + j) % n], RING_COS[(i + j) % n]) - TA[ord[i]];
      da = Math.atan2(Math.sin(da), Math.cos(da)); err += da * da;
    }
    if (err < bestE) { bestE = err; off = j; }
  }
  const RANK: number[] = [];
  for (let i = 0; i < n; i++) RANK[ord[i]] = i;
  const SH: { tcx: number; tcy: number; ox: number; oy: number; qx: number; qy: number; si: number; mk: number; x: number; y: number; sc: number }[] = [];
  const holder: number[] = Array(n).fill(-1);
  let stored = 0;
  for (let k = 0; k < n; k++) {
    const tc = k % 3, tr = Math.floor(k / 3), rk = RANK[k];
    const tcx = tx0 + (tc + 0.5) * tw, tcy = ty0 + (tr + 0.5) * th;
    const ox = tcx + (tcx - cx) * 0.22 * sp, oy = tcy + (tcy - cy) * 0.3 * sp;
    const si = (rk + off + nn) % n, mk = easeIO((p - 0.55 - rk * 0.014) / 0.28);
    const dx = NX[si] - ox, dy = NY[si] - oy, len = Math.hypot(dx, dy) || 1;
    // the same gentle clockwise bend on every path, so the flight reads as one swirl
    const qx = (ox + NX[si]) / 2 - (dy / len) * len * 0.12, qy = (oy + NY[si]) / 2 + (dx / len) * len * 0.12;
    const u1 = 1 - mk, px = u1 * u1 * ox + 2 * u1 * mk * qx + mk * mk * NX[si], py = u1 * u1 * oy + 2 * u1 * mk * qy + mk * mk * NY[si];
    const sc = 1 + ((2 * rN) / tw - 1) * mk;
    SH.push({ tcx, tcy, ox, oy, qx, qy, si, mk, x: px, y: py, sc });
    if (mk >= 1) { holder[si] = k; stored++; }
  }

  // which node the pointer is on (I.x / I.y are in cover-height units)
  if (I.on && ringA > 0.5) {
    let best = Math.max(26, h * 0.085); I.node = -1;
    for (let j = 0; j < n; j++) { const nd = Math.hypot(NX[j] - I.x * h, NY[j] - I.y * h); if (nd < best) { best = nd; I.node = j; } }
  } else if (I.node !== -1) I.node = -1;
  const sel = I.node;

  // live: the most recent storage proof. It holds steady (no fade in/out) and only the node
  // and the number change, every few seconds, so nothing on the ring pulses.
  const PING = 6, pj = live ? (Math.floor(t / PING) * 5 + 3) % n : -1;

  // ---- pass 1: dither shapes ----
  const S = dbuf(C, w, h), PK: number[] = [];
  dshape(S, 0, 0, w, h, (x, y) => plasma(x, y, t) * 0.8);

  if (ringA > 0) {
    // dotted arcs between neighbours, drawn in as the ring appears
    for (let j = 0; j < n; j++) {
      const j2 = (j + 1) % n, ax = NX[j], ay = NY[j], ex = NX[j2] - ax, ey = NY[j2] - ay, al = Math.hypot(ex, ey);
      const steps = Math.floor(al / 9), lim = steps * ringA;
      for (let i = 1; i < lim; i++) {
        const f = i / steps, dxp = ax + ex * f, dyp = ay + ey * f;
        if (Math.hypot(dxp - ax, dyp - ay) < rN + 3 || Math.hypot(dxp - NX[j2], dyp - NY[j2]) < rN + 3) continue;
        dshape(S, dxp - 0.8, dyp - 0.8, dxp + 0.8, dyp + 0.8, 0.3);
      }
      if (live) {
        // one packet per link, always moving clockwise. Kept out of the dither pass (a moving
        // shape re-samples the Bayer grid every frame and blinks); drawn crisp after the flush instead.
        const pu = (t * 0.32 + j * 0.37) % 1, ppx = ax + ex * pu, ppy = ay + ey * pu;
        const dA = Math.hypot(ppx - ax, ppy - ay), dB = Math.hypot(ppx - NX[j2], ppy - NY[j2]), gap = rN + 4;
        // fade in/out over a few px as it leaves/enters a node, so it never pops on or off
        const pa = Math.min(1, Math.max(0, (dA - gap) / 10), Math.max(0, (dB - gap) / 10));
        if (pa > 0) PK.push(ppx, ppy, pa);
      }
    }
    // nodes: faint outline while empty, solid lime once they hold a shard
    // light: a dark-dotted rim and a denser glow (drawn dark by dflush's `lo`) so the lime reads on cream
    const lt = !isDark(), rimV = lt ? 0.72 : 0.5, haloV = lt ? 0.4 : 0.2;
    for (let j = 0; j < n; j++) {
      const nx0 = NX[j], ny0 = NY[j], full = holder[j] >= 0, hot = j === sel;
      const R = rN * (hot ? 1.25 : 1), H2 = R * 2.2;
      dshape(S, nx0 - H2, ny0 - H2, nx0 + H2, ny0 + H2, (x, y) => {
        const d = Math.hypot(x - nx0, y - ny0);
        if (d < R) return full ? (d > R - 2.2 ? (hot ? 1 : rimV) : 0.5) : d > R - 2.2 ? 0.42 * ringA : 0;
        if (full && d < H2) { const g = 1 - (d - R) / (H2 - R); return haloV * g * g; }
        return 0;
      });
    }
    // selected node: a marching beam from the manifest
    if (sel >= 0) {
      const bx = NX[sel] - cx, by = NY[sel] - cy, bl = Math.hypot(bx, by), bs = Math.floor(bl / 3);
      for (let i = 0; i < bs; i++) {
        const fu = i / bs, d0 = fu * bl;
        if (d0 > bl - rN - 2) continue;
        const ux = cx + bx * fu, uy = cy + by * fu;
        if (Math.abs(ux - cx) < 11.5 * cw && Math.abs(uy - cy) < lh * 2.6) continue; // keep the manifest text clear
        dshape(S, ux - 1.2, uy - 1.2, ux + 1.2, uy + 1.2, (((fu * 14 - t * 3) % 1) + 1) % 1 < 0.45 ? 0.95 : 0.4);
      }
    }
  }

  // scrambling cells at the encryption front
  if (front > 0 && front < 1 && sp < 0.02) {
    for (let r = 0; r < ROWS; r++) for (let k = RW[r].a; k < RW[r].b; k++) {
      if (RW[r].src.charAt(k) === ' ') continue;
      const gx = cl + cw + k * cw;
      dshape(S, gx, RW[r].y - fs * 0.6, gx + cw, RW[r].y + fs * 0.6, 0.62);
    }
  }

  // shards in flight: a fading dotted trail, and the tile fills with lime as it lands
  for (let k = 0; k < n; k++) {
    const o = SH[k];
    if (o.mk <= 0 || o.mk >= 1) continue;
    const t0 = Math.max(0, o.mk - 0.4);
    for (let i = 0; i <= 18; i++) {
      const uu = t0 + (o.mk - t0) * (i / 18), v1 = 1 - uu;
      const lx = v1 * v1 * o.ox + 2 * v1 * uu * o.qx + uu * uu * NX[o.si], ly = v1 * v1 * o.oy + 2 * v1 * uu * o.qy + uu * uu * NY[o.si];
      dshape(S, lx - 1.3, ly - 1.3, lx + 1.3, ly + 1.3, 0.1 + 0.4 * (i / 18));
    }
    const hw2 = (tw * o.sc) / 2, hh2 = (th * o.sc) / 2, fill = o.mk < 0.35 ? 0.1 : 0.1 + ((o.mk - 0.35) / 0.65) * 0.4;
    dshape(S, o.x - hw2, o.y - hh2, o.x + hw2, o.y + hh2, fill);
  }

  // manifest in the middle once shards leave; the count sits on a lime band when every shard is home
  const showHub = p > 0.86, hubW = 21 * cw, hubY = cy - lh;
  if (showHub && stored === n) dshape(S, cx - hubW / 2, hubY + lh * 2 - fs * 0.75, cx + hubW / 2, hubY + lh * 2 + fs * 0.75, 0.5);

  // readout box geometry for the pointed-at node (its header is a dithered lime band, like Lern's marker rows)
  const bw = 19 * cw, bh = lh * 4 + lh * 0.4;
  let rx0 = 0, ry0 = 0;
  if (sel >= 0) {
    rx0 = NX[sel] > cx ? NX[sel] - rN - cw - bw : NX[sel] + rN + cw;
    ry0 = Math.max(6, Math.min(h - bh - 6, NY[sel] - bh / 2));
    rx0 = Math.max(6, Math.min(w - bw - 6, rx0));
    dshape(S, rx0, ry0, rx0 + bw, ry0 + lh * 1.1, 0.5);
  }

  dflush(ctx, S, w, h, C, isDark() ? null : STORZ_LIGHT_DOTS);

  // packets: solid lime dots with a soft halo, fixed size and colour, sub-pixel smooth motion
  for (let i = 0; i < PK.length; i += 3) {
    ctx.fillStyle = rgba(C.acc, 0.18 * PK[i + 2]);
    ctx.beginPath(); ctx.arc(PK[i], PK[i + 1], 5, 0, 6.2832); ctx.fill();
    ctx.fillStyle = rgba(C.acc, PK[i + 2]);
    ctx.beginPath(); ctx.arc(PK[i], PK[i + 1], 2.2, 0, 6.2832); ctx.fill();
  }

  // ---- pass 2: crisp text on top ----
  const drawRows = (alpha: number) => {
    for (let r = 0; r < ROWS; r++) {
      const q = RW[r], x0 = cl + cw;
      ctx.font = mono(fs, r === 0 && q.a === 0 ? 600 : 400);
      if (q.a > 0) { ctx.fillStyle = rgba(C.acc, 0.9 * alpha); ctx.fillText(q.cip.slice(0, q.a), x0, q.y); }
      if (q.b > q.a) { ctx.fillStyle = rgba(C.onHi, alpha); ctx.fillText(q.scr.slice(q.a, q.b), x0 + q.a * cw, q.y); }
      if (q.b < q.src.length) { ctx.fillStyle = rgba(C.paper, (r === 0 ? 1 : 0.82) * alpha); ctx.fillText(q.src.slice(q.b), x0 + q.b * cw, q.y); }
    }
    ctx.font = mono(fs);
  };

  if (sp <= 0) {
    drawRows(1);
    ctx.strokeStyle = rgba(C.paper, 0.3); ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(cl) + 0.5, Math.round(ct) + 0.5, Math.round(cardW) - 1, Math.round(cardH) - 1);
    // header rule + status line under the card
    ctx.fillStyle = rgba(C.paper, 0.2); ctx.fillRect(Math.round(cl + cw), Math.round(ct + lh * 1.3), Math.round(cardW - cw * 2), 1);
    const stat = front <= 0 ? '2.4 MB · plain text' : front < 1 ? 'encrypting · AES-256 · ' + Math.round(front * 100) + '%' : 'encrypted · AES-256';
    ctx.textAlign = 'center'; ctx.fillStyle = rgba(front > 0 ? C.acc : C.paper, front > 0 ? 1 : 0.5);
    ctx.fillText(stat, cx, Math.min(h - fs, ct + cardH + lh * 0.9)); ctx.textAlign = 'left';
  } else {
    // each tile is a clipped, scaled window onto the card
    for (let k = 0; k < n; k++) {
      const s2 = SH[k], ta = clamp01(1 - s2.mk / 0.7);
      ctx.save();
      ctx.translate(s2.x, s2.y); ctx.scale(s2.sc, s2.sc);
      ctx.beginPath(); ctx.rect(-tw / 2, -th / 2, tw, th); ctx.clip();
      if (ta > 0) { ctx.translate(-s2.tcx, -s2.tcy); drawRows(ta); ctx.translate(s2.tcx, s2.tcy); }
      ctx.restore();
      if (s2.mk < 1) {
        const ow = tw * s2.sc, oh = th * s2.sc;
        ctx.strokeStyle = rgba(C.acc, 0.8 * sp); ctx.lineWidth = 1;
        ctx.strokeRect(Math.round(s2.x - ow / 2) + 0.5, Math.round(s2.y - oh / 2) + 0.5, Math.max(1, Math.round(ow) - 1), Math.max(1, Math.round(oh) - 1));
        if (s2.mk > 0.15 && s2.mk < 0.9) { ctx.textAlign = 'center'; ctx.fillStyle = rgba(C.paper, 0.75); ctx.fillText(pad2(k + 1), s2.x, s2.y - oh / 2 - fs * 0.7); ctx.textAlign = 'left'; }
      }
    }
  }

  // node labels, pushed outward from the ring
  if (ringA > 0) {
    ctx.textAlign = 'center';
    for (let j = 0; j < n; j++) {
      const baseA = (holder[j] >= 0 ? 0.6 : 0.3) * ringA;
      if (j === sel) ctx.fillStyle = rgba(C.acc, 1);
      else if (j === pj && sel < 0) ctx.fillStyle = rgba(C.acc, 0.85); // last-proved node: steady lime label
      else ctx.fillStyle = rgba(C.paper, baseA);
      // pushed past the node's glow, further on diagonals so the label never sits on it
      ctx.fillText('n' + pad2(j + 1), NX[j] + RING_COS[j] * (rN * 2.2 + cw * 1.8 + 2), NY[j] + RING_SIN[j] * (rN * 2.2 + fs * 0.7));
    }
    ctx.textAlign = 'left';
  }

  // manifest: the one small record that knows where every shard went
  if (showHub) {
    const ha = clamp01((p - 0.86) / 0.08), done = stored === n;
    ctx.textAlign = 'center';
    ctx.fillStyle = rgba(C.paper, 0.45 * ha); ctx.fillText('manifest', cx, hubY);
    ctx.fillStyle = rgba(C.paper, 0.9 * ha); ctx.fillText('root ' + cid(nn + 1, 4) + '…', cx, hubY + lh);
    ctx.font = mono(fs, 600);
    ctx.fillStyle = done ? rgba(C.onHi, 1) : rgba(C.acc, ha);
    ctx.fillText(stored + '/' + n + ' shards stored', cx, hubY + lh * 2);
    ctx.font = mono(fs);
    if (pj >= 0 && sel < 0) {
      ctx.fillStyle = rgba(C.acc, 0.75 * ha);
      ctx.fillText('last proof ✓ n' + pad2(pj + 1) + ' · ' + (18 + Math.floor(h1(pj + Math.floor(t / PING)) * 60)) + ' ms', cx, hubY + lh * 3);
    }
    ctx.textAlign = 'left';
  }

  // readout for the node under the pointer, opening toward the middle
  if (sel >= 0) {
    const hk = holder[sel];
    ctx.fillStyle = rgba(C.ink, 0.94); ctx.fillRect(Math.round(rx0), Math.round(ry0 + lh * 1.1), Math.round(bw), Math.round(bh - lh * 1.1));
    ctx.strokeStyle = rgba(C.paper, 0.3); ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(rx0) + 0.5, Math.round(ry0) + 0.5, Math.round(bw) - 1, Math.round(bh) - 1);
    const lx0 = rx0 + cw, ly0 = ry0 + lh * 0.55;
    ctx.font = mono(fs, 600); ctx.fillStyle = rgba(C.onHi, 1);
    ctx.fillText('node ' + pad2(sel + 1) + ' · ' + STORZ_REG[sel], lx0, ly0);
    ctx.font = mono(fs);
    if (hk >= 0) {
      ctx.fillStyle = rgba(C.paper, 0.9); ctx.fillText('shard ' + pad2(hk + 1) + '/12', lx0, ly0 + lh * 1.1);
      ctx.fillStyle = rgba(C.acc, 1); ctx.fillText(cid(hk * 13 + nn * 101 + 5, 6) + '…', lx0, ly0 + lh * 2.1);
      ctx.fillStyle = rgba(C.paper, 0.6); ctx.fillText(Math.round(180 + h1(hk + nn) * 60) + ' KB · encrypted', lx0, ly0 + lh * 3.1);
    } else {
      ctx.fillStyle = rgba(C.paper, 0.6); ctx.fillText('waiting for shard', lx0, ly0 + lh * 1.1);
      ctx.fillStyle = rgba(C.paper, 0.3); ctx.fillText(rep('·', 12), lx0, ly0 + lh * 2.1);
    }
  }
};

const GLYPH: Partial<Record<CoverKind, GlyphFn>> = { lern: glyphLern, codz: glyphCodz, storz: glyphStorz };

// [hover tag, live tag, interactive hint, button label]
const TAGS: Record<CoverKind, [string, string, string, string]> = {
  money: ['Hover: raw financials', 'Valuing the stock', 'Point at a year · click for another stock', 'New stock'],
  lern: ['Hover: type a topic', 'Live · writing the course', 'Move over a chapter · click for a new topic', 'New topic'],
  codz: ['Hover: 1 bug found', 'Live · fixing bugs', 'Click a line to plant a bug · move down to fix', 'Plant a bug'],
  storz: ['Hover: one file', 'Live · 12 shards synced', 'Point at a node · click to re-shard', 'Re-shard'],
};

// The story each cover tells, in three plain steps. The case-study cover highlights the current one.
const STEPS: Record<CoverKind, [string, string, string]> = {
  money: ['Raw financials', 'Revenue by year', 'Fair value'],
  lern: ['Type a topic', 'Course writes itself', 'Ready to learn'],
  codz: ['Bug flagged', 'Review pass', 'Bug fixed'],
  storz: ['One file', 'Encrypted into shards', 'Spread across nodes'],
};

// Which step is on screen. Each mirrors the timing inside its cover above.
const STAGE: Record<CoverKind, (t: number, p: number, I: Input) => number> = {
  money: (t, p, I) => {
    const pp = Math.min(p, I.n ? Math.min(1, I.ck * 0.8) : 1);
    return pp < 0.45 ? 0 : pp < 0.97 ? 1 : 2;
  },
  lern: (t, p, I) => {
    const live = p >= 0.999 && t > 2.6;
    const prog = I.n > 0 ? Math.min(1, (I.ck * 0.2) % 1.25) : live ? Math.min(1, ((t - 2.6) * 0.2) % 1.25) : p;
    return prog < 0.12 ? 0 : prog < 1 ? 1 : 2;
  },
  codz: (t, p, I) => {
    const { scan, bugRow } = codzState(t, p, I);
    return (bugRow + 1) / 13 < scan ? 2 : scan > 0.02 ? 1 : 0;
  },
  storz: (t, p, I) => {
    p = storzP(p, I);
    return p < 0.22 ? 0 : p < 0.6 ? 1 : 2;
  },
};

/**
 * A dithered, meaningful project cover. Money is a dot field; Lern, Codz and Storz draw real text over a dot layer.
 * Default: plays while on screen or hovered → rewinds when it leaves.
 * `interactive`: always running, with a 3-step strip naming what's on screen; each project reacts to pointing and clicking.
 */
export default function ProjectCover({
  kind, label, height = 340, interactive = false,
}: { kind: CoverKind; label: string; height?: number | string; interactive?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const hovRef = useRef(interactive);
  const autoRef = useRef(false); // playing because the cover is on screen
  const input = useRef<Input>({ ...IDLE });
  const target = useRef({ x: 0, y: 0 });
  const clickAt = useRef(-99);
  const clock = useRef(0);
  const [hovState, setHov] = useState(false);
  const hov = interactive || hovState;
  const [stage, setStage] = useState(0);
  const stageRef = useRef(0);
  const glyphKind = !!GLYPH[kind];

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const reduced = prefersReducedMotion();
    const glyph = GLYPH[kind];
    let img: ImageData | null = null, p = 0, ct = 0, drawn = false, frame = 0, last = 0, raf = 0, visible = false, lastN = 0; // set by the observer; below-the-fold covers draw nothing until scrolled to
    // Home-page covers play whenever they're on screen (hover still works), so the motion is actually seen.
    const autoplay = !interactive;
    const stopObs = observeVisible(cv, (v) => {
      visible = v;
      if (autoplay) { autoRef.current = v; hovRef.current = v; setHov(v); }
    });

    // [ground, lime, shape]. Dark: page ground + soft grey shapes, so the cover isn't a bright panel.
    // Read once (and on a theme flip): getComputedStyle every frame forces a style recalc.
    const pal: RGB[] = [PAPER, readAccent(cv), INK];
    const setPal = () => {
      pal[0] = THEME.dark ? THEME.bg : PAPER; pal[1] = readAccent(cv); pal[2] = THEME.dark ? THEME.soft : INK;
    };
    setPal();

    // Glyph palette. Light: `ink` = ground (paper), `paper` = text (ink), `acc` = deep green for coloured text
    // (lime text on paper is ~1.1:1), `hi` = lime fills behind ink text. Dark: `ink` = page ground,
    // `paper` = off-white text, `acc` = lime (readable on dark), `dot` = soft dither dots, tag = lime chip with dark text.
    const C: GlyphPal = { st: null, cell: 2, ink: PAPER, paper: INK, acc: [46, 104, 0], hi: pal[1], dot: INK, onHi: INK, tagBg: INK, tagFg: pal[1] };
    const setGlyphPal = () => {
      const dk = THEME.dark;
      C.ink = dk ? THEME.bg : PAPER; C.paper = dk ? THEME.fg : INK; C.acc = dk ? pal[1] : [46, 104, 0];
      C.hi = pal[1]; C.dot = dk ? THEME.soft : INK; C.onHi = dk ? INK : C.paper; // text on lime stays dark
      C.tagBg = dk ? pal[1] : INK; C.tagFg = dk ? INK : pal[1];
    };
    setGlyphPal();
    const offTheme = onTheme(() => { setPal(); setGlyphPal(); drawn = false; });

    // glyph text uses Geist Mono as next/font registered it; repaint once the font is in
    const monoVar = getComputedStyle(document.documentElement).getPropertyValue('--font-geist-mono').trim();
    if (monoVar) MONO = `${monoVar}, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
    if (glyph && document.fonts?.load) document.fonts.load(`12px ${MONO}`).then(() => { drawn = false; }, () => {});

    // Resolution: dots are ≥1.5 CSS px and the grid is capped at MAX_COLS columns, so a 1440px-wide
    // case-study cover costs about the same as a small home card. `slow` coarsens the dots on
    // low-end devices, and again whenever frames keep taking too long (see tick).
    const MAX_COLS = 520;
    const nav = navigator as Navigator & { deviceMemory?: number };
    let slow = (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4 ? 1 : 0, ema = 0, samples = 0;
    const cellSize = () => Math.min(8, Math.max(1.5, cssW / MAX_COLS) + slow * 0.75);

    // Size comes from a ResizeObserver so the loop never forces layout mid-scroll.
    let cssW = cv.clientWidth, cssH = cv.clientHeight;
    const ro = new ResizeObserver(([en]) => { cssW = en.contentRect.width; cssH = en.contentRect.height; drawn = false; });
    ro.observe(cv);

    // While the page scrolls, idle or rewinding covers skip frames so scrolling stays smooth,
    // but a playing cover keeps drawing (pausing it made it jump mid-animation after Lenis's glide).
    let lastDraw = 0, lastScroll = -1e4;
    // Browsers don't update hover while a page is scrolling (only once it stops), so a cover that
    // glides under a still pointer never got pointerenter. Track the pointer and hit-test on scroll.
    const ptr = { x: -1, y: -1 };
    const onPtr = (e: PointerEvent) => { if (e.pointerType !== 'touch') { ptr.x = e.clientX; ptr.y = e.clientY; } };
    const onScroll = () => {
      lastScroll = performance.now();
      const el = wrapRef.current;
      if (interactive || autoplay || ptr.x < 0 || !el || !visible) return;
      const r = el.getBoundingClientRect();
      const inside = ptr.x >= r.left && ptr.x <= r.right && ptr.y >= r.top && ptr.y <= r.bottom;
      if (inside !== hovRef.current) { hovRef.current = inside; setHov(inside); }
    };
    window.addEventListener('pointermove', onPtr, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    const draw = (t: number, prog: number) => {
      const I = interactive ? input.current : IDLE;
      if (glyph) {
        // glyph covers are text drawn at device resolution; their dot layer is scaled up crisp
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const GW = Math.max(8, Math.round(cssW * dpr)), GH = Math.max(8, Math.round(cssH * dpr));
        if (cv.width !== GW || cv.height !== GH) { cv.width = GW; cv.height = GH; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        C.cell = Math.max(2, cellSize()); // dither dot size in CSS px
        glyph(ctx, cssW, cssH, t, prog, I, C);
        return;
      }
      const cell = cellSize();
      const W = Math.max(8, Math.round(cssW / cell)), H = Math.max(8, Math.round(cssH / cell));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; img = null; }
      if (!img) img = ctx.createImageData(W, H);
      const d = img.data, ar = W / H;
      // Money's "raw transactions" scatter is the only per-pixel offset, and only while it builds.
      const scatter = Math.pow(1 - prog, 2) * 16 * (3 / cell);

      const inv = 1 / H;
      for (let y = 0; y < H; y++) {
        const br = BAYER[y & 7], fy = y * inv;
        for (let x = 0; x < W; x++) {
          let v: number;
          if (scatter > 0.3) {
            const sx = x + (rand(x, y, frame) * 2 - 1) * scatter;
            const sy = y + (rand(y, x, frame + 3) * 2 - 1) * scatter * 0.6;
            v = money(sx * inv, sy * inv, t, prog, ar, I);
          } else v = money(x * inv, fy, t, prog, ar, I);
          v = v < 0 ? 0 : v > 1 ? 1 : v;
          let q: number;
          if (v >= 0.5) { q = Math.floor(v * 2 + br[x & 7]); if (q > 2) q = 2; } // lime ↔ ink: dither freely
          else { // paper ↔ lime: narrow the speckle band, lime dots on paper read as noise
            let tl = (v * 2 - 0.5) * 3 + 0.5; tl = tl < 0 ? 0 : tl > 1 ? 1 : tl;
            q = tl + br[x & 7] >= 1 ? 1 : 0;
          }
          const c = pal[q], i = (y * W + x) * 4;
          d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
        }
      }
      ctx.putImageData(glow(img), 0, 0);
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      frame++;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const I = input.current;
      if (I.on) { I.x += (target.current.x - I.x) * 0.25; I.y += (target.current.y - I.y) * 0.25; }
      I.ck = I.n ? ct - clickAt.current : 99;
      const on = hovRef.current && !reduced;
      const tg = on ? 1 : 0;
      let nxt: number;
      if (kind === 'storz') {
        // Storz: constant-speed progress (2.6s in, 1s out); the cover eases it in-out, so the
        // file eases apart into shards instead of snapping open the moment it starts.
        // Hold still once it arrives: at p === tg it must not step back (that made p wobble 1 → 0.98 → 1
        // every few frames, so everything gated on `live` — proof line, packets — blinked).
        nxt = tg > p ? Math.min(1, p + dt / 2.6) : tg < p ? Math.max(0, p - dt / 1) : p;
      } else {
        // the others ease out towards the target; per-second rates so 120Hz screens aren't 2× faster
        const rate = tg > p ? 0.035 : 0.09;
        nxt = p + (tg - p) * (1 - Math.pow(1 - rate, dt * 60));
        if (Math.abs(nxt - tg) < 0.004) nxt = tg;
      }
      const moving = nxt !== p;
      p = nxt;
      if (on) ct += dt; else if (p === 0) ct = 0;
      clock.current = ct;
      if (interactive) {
        const s = STAGE[kind](ct, p, I);
        if (s !== stageRef.current) { stageRef.current = s; setStage(s); }
      }
      if (reduced) { if (!drawn || lastN !== I.n) { draw(kind === 'lern' ? 7.4 : 3.5, 1); drawn = true; lastN = I.n; } return; }
      if (!visible || (drawn && !(on || moving))) return;
      if (drawn && p !== 0 && ((!on && now - lastScroll < 150) || now - lastDraw < 15)) return;
      lastDraw = now;
      const s0 = performance.now();
      draw(ct, p); drawn = true;
      // adaptive quality: if frames keep costing more than ~10ms, use bigger dots (up to 4 steps)
      const ms = performance.now() - s0;
      ema = samples++ ? ema * 0.85 + ms * 0.15 : ms;
      if (samples > 8 && ema > 10 && slow < 4) { slow++; samples = 0; }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      stopObs();
      ro.disconnect();
      offTheme();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPtr);
    };
  }, [kind, interactive]);

  // Touch taps aren't hovers: a tap fires enter + leave instantly, which used to stop an
  // autoplaying cover mid-animation until it was scrolled away and back.
  const enter = (e: React.PointerEvent) => { if (e.pointerType === 'touch') return; hovRef.current = true; setHov(true); };
  const leave = (e: React.PointerEvent) => {
    input.current.on = false;
    if (e.pointerType === 'touch') return;
    hovRef.current = interactive || autoRef.current;
    setHov(hovRef.current);
  };

  const toField = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.height, y: (e.clientY - r.top) / r.height };
  };
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || e.pointerType === 'touch') return;
    // only the picture itself is "pointing"; over the button the cover plays on its own
    if (e.target !== ref.current) { input.current.on = false; return; }
    const f = toField(e);
    target.current = f;
    if (!input.current.on) { input.current.x = f.x; input.current.y = f.y; }
    input.current.on = true;
  };
  const fire = (fy: number) => {
    const I = input.current;
    I.n++; clickAt.current = clock.current;
    const rows = 13, row = Math.floor((fy - 0.06) / (0.88 / rows));
    I.bug = row >= 1 && row < rows ? row : 2 + ((I.n * 5) % 10);
  };
  const poke = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    const f = toField(e);
    fire(f.y);
  };
  const act = () => {
    fire(input.current.n % 2 ? 0.35 : 0.62);
  };

  return (
    <div
      ref={wrapRef}
      onPointerEnter={enter}
      onPointerLeave={leave}
      onPointerMove={move}
      className="relative h-full overflow-hidden bg-paper"
      style={{ height, cursor: interactive ? 'default' : 'pointer' }}
    >
      <canvas
        ref={ref}
        role="img"
        aria-label={label}
        onPointerDown={poke}
        className="block h-full w-full touch-manipulation"
        style={{ imageRendering: glyphKind ? 'auto' : 'pixelated' }}
      />
      {interactive && (
        // what's happening right now, in words: 1 → 2 → 3 with the current step lit up
        <ol aria-label="What the animation shows" className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1 font-mono text-[11px] uppercase tracking-[0.06em]">
          {STEPS[kind].map((s, k) => (
            <li
              key={s}
              aria-current={k === stage ? 'step' : undefined}
              className={`items-center gap-1 ${k === stage ? 'flex' : 'hidden sm:flex'}`}
            >
              {k > 0 && <span aria-hidden="true" className="hidden px-0.5 text-muted-ink sm:inline">→</span>}
              <span
                className="border border-line px-1.5 py-0.5 transition-colors duration-300"
                // text on lime is always dark (--coal = ink in light)
                style={{ background: k === stage ? 'var(--acc)' : 'var(--paper)', color: k === stage ? 'var(--coal)' : 'var(--color-muted-ink)' }}
              >
                {k + 1} · {s}
              </span>
            </li>
          ))}
        </ol>
      )}
      {interactive && (
        <button
          type="button"
          onClick={act}
          className="absolute bottom-2.5 left-2.5 flex h-10 items-center gap-1.5 bg-night px-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-snow hover:bg-acc hover:text-ink"
        >
          <span aria-hidden="true">↻</span>
          {TAGS[kind][3]}
        </button>
      )}
      <span
        className={`pointer-events-none absolute bottom-2.5 right-2.5 border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink ${interactive ? 'hidden sm:block' : ''}`}
        style={{ background: hov ? 'var(--acc)' : 'var(--paper)', color: hov ? 'var(--coal)' : 'var(--ink)' }}
      >
        {interactive ? TAGS[kind][2] : hov ? TAGS[kind][1] : TAGS[kind][0]}
      </span>
    </div>
  );
}
