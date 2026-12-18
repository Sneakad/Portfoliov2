// Shared helpers for the dithered canvas visuals on the home page.
// Every visual renders at low resolution, then maps each pixel to one of three tones
// (ink · accent · paper) with an 8×8 Bayer matrix, and is scaled up with `image-rendering: pixelated`.

export type RGB = [number, number, number];

export const INK: RGB = [17, 17, 16];
export const PAPER: RGB = [241, 240, 234];
export const WHITE: RGB = [255, 255, 255];

function buildBayer(): number[][] {
  let m: number[][] = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const size = n * 2;
    const next: number[][] = [];
    for (let y = 0; y < size; y++) {
      const row: number[] = [];
      for (let x = 0; x < size; x++) {
        const q = y < n ? (x < n ? 0 : 2) : x < n ? 3 : 1;
        row.push(m[y % n][x % n] * 4 + q);
      }
      next.push(row);
    }
    m = next;
  }
  return m.map((r) => r.map((v) => (v + 0.5) / 64));
}

export const BAYER = buildBayer();

export function hexToRgb(hex: string, fallback: RGB = [197, 250, 110]): RGB {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  const n = parseInt(h, 16);
  if (Number.isNaN(n) || h.length !== 6) return fallback;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Reads the accent colour from the `--acc` CSS variable so the whole page stays in sync. */
export function readAccent(el?: Element | null): RGB {
  if (typeof window === 'undefined') return [197, 250, 110];
  const v = getComputedStyle(el ?? document.documentElement).getPropertyValue('--acc');
  return hexToRgb(v);
}

export function rand(x: number, y: number, f: number): number {
  let n = (x * 374761393 + y * 668265263 + f * 982451653) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = n ^ (n >>> 16);
  return (n >>> 0) / 4294967295;
}

export const hash = (k: number) => Math.abs(Math.sin(k * 12.9898 + 4.1) * 43758.5453) % 1;

export const grey = (v: number) => {
  const c = Math.max(0, Math.min(255, Math.round(v * 255)));
  return `rgb(${c},${c},${c})`;
};

export function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Keeps a canvas' backing store at (css size / cell) so each dither dot is `cell` CSS px. */
export function fitCanvas(cv: HTMLCanvasElement, cell: number) {
  const W = Math.max(8, Math.round(cv.clientWidth / cell));
  const H = Math.max(8, Math.round(cv.clientHeight / cell));
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  return { W, H };
}

/** Observe visibility so off-screen canvases stop animating. */
export function observeVisible(el: Element, onChange: (visible: boolean) => void) {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const io = new IntersectionObserver((entries) => onChange(entries[entries.length - 1].isIntersecting));
  io.observe(el);
  return () => io.disconnect();
}


/* ---- Theme ----
 * <html data-theme="dark|light">. THEME holds the live palette and is mutated in place
 * on the `site-theme` event, so canvases can read THEME.x every frame.
 *   bg    = page ground          fg    = main text / strokes
 *   night = dark blocks/strips   snow  = text on dark blocks
 *   line  = hairlines            raise = raised surface (cards, keys)
 *   soft  = filled shapes (pale lime-white in dark; glow() turns it into a green ramp) */
export type Theme = { dark: boolean; bg: RGB; fg: RGB; night: RGB; snow: RGB; line: RGB; raise: RGB; soft: RGB };
export const THEME: Theme = { dark: false, bg: PAPER, fg: INK, night: INK, snow: PAPER, line: INK, raise: WHITE, soft: INK };

export function isDark(): boolean {
  return typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
}

/** Mirrors html[data-theme=dark] in app/globals.css. */
export function syncTheme() {
  const d = isDark();
  THEME.dark = d;
  THEME.bg = d ? [20, 20, 21] : PAPER;
  THEME.fg = d ? [236, 235, 228] : INK;
  THEME.night = d ? [26, 26, 28] : INK;
  THEME.snow = d ? [236, 235, 228] : PAPER;
  THEME.line = d ? [58, 58, 55] : INK;
  THEME.raise = d ? [36, 36, 38] : WHITE;
  THEME.soft = d ? [232, 252, 200] : INK;
}

/** Calls fn whenever the theme flips (after THEME is updated). Returns an unsubscribe function. */
export function onTheme(fn: () => void) {
  if (typeof window === 'undefined') return () => {};
  const h = () => { syncTheme(); fn(); };
  window.addEventListener('site-theme', h);
  return () => window.removeEventListener('site-theme', h);
}

if (typeof window !== 'undefined') {
  syncTheme();
  window.addEventListener('site-theme', syncTheme);
}

/* ---- Dark glow pass ----
 * Call on an ImageData right before putImageData. Light mode: no-op.
 * Dark: every lit pixel is re-shaded onto a 6-step green RAMP by depth into its shape and a
 * top-down light, ordered-dithered between steps (with sparse near-black specks); dark pixels
 * near lit areas pick up a soft green halo (bloom). Transparent pixels get the halo as partial alpha. */
type GlowBuf = { n: number; lit: Float32Array; kind: Uint8Array; a: Float32Array; b: Float32Array; t: Float32Array };
let GB: GlowBuf | null = null;

function boxBlur(src: Float32Array, dst: Float32Array, tmp: Float32Array, W: number, H: number, R: number) {
  const inv = 1 / (2 * R + 1);
  for (let y = 0; y < H; y++) {
    const row = y * W;
    let s = 0;
    for (let x = -R; x <= R; x++) s += src[row + (x < 0 ? 0 : x >= W ? W - 1 : x)];
    for (let x = 0; x < W; x++) {
      tmp[row + x] = s * inv;
      const a = x + R + 1, b = x - R;
      s += src[row + (a >= W ? W - 1 : a)] - src[row + (b < 0 ? 0 : b)];
    }
  }
  for (let x = 0; x < W; x++) {
    let s = 0;
    for (let y = -R; y <= R; y++) s += tmp[(y < 0 ? 0 : y >= H ? H - 1 : y) * W + x];
    for (let y = 0; y < H; y++) {
      dst[y * W + x] = s * inv;
      const c = y + R + 1, e = y - R;
      s += tmp[(c >= H ? H - 1 : c) * W + x] - tmp[(e < 0 ? 0 : e) * W + x];
    }
  }
}

// Dark-mode shade ramp: near-black green -> deep -> mid -> lime-ish -> brand lime -> pale highlight.
const RAMP: RGB[] = [[18, 26, 14], [40, 72, 26], [92, 146, 44], [150, 208, 76], [197, 250, 110], [226, 255, 172]];

/** `band`: lime bands that carry text keep a narrow, bright range so the text stays readable. */
export function glow(img: ImageData, opts?: { band?: boolean }): ImageData {
  if (!THEME.dark || !img) return img;
  const W = img.width, H = img.height, N = W * H, d = img.data;
  if (!GB || GB.n !== N) {
    GB = { n: N, lit: new Float32Array(N), kind: new Uint8Array(N), a: new Float32Array(N), b: new Float32Array(N), t: new Float32Array(N) };
  }
  const { lit, kind, a: A, b: Bm, t: T } = GB;
  let gr = 0, gg = 0, gb = 0, gn = 0; // average lime colour -> halo tint
  for (let k = 0; k < N; k++) {
    const o = k * 4, r = d[o], g = d[o + 1], bl = d[o + 2];
    if (d[o + 3] < 8 || (r < 90 && g < 90 && bl < 90)) { lit[k] = 0; kind[k] = 0; continue; }
    lit[k] = 1;
    if (g - bl > 60 && g - r > 20) { kind[k] = 1; if (gn < 4096) { gr += r; gg += g; gb += bl; gn++; } } else kind[k] = 2;
  }
  const R1 = W > 160 ? 2 : 1;
  boxBlur(lit, A, T, W, H, R1);    // local density
  boxBlur(A, Bm, T, W, H, R1 * 3); // wide, soft halo
  const hr = gn ? gr / gn : 197, hg = gn ? gg / gn : 250, hb = gn ? gb / gn : 110;
  const band = !!opts?.band, L = RAMP.length - 1;
  for (let k = 0; k < N; k++) {
    const o = k * 4, kd = kind[k];
    if (kd) {
      const x = k % W, y = (k - x) / W, bt = BAYER[y & 7][x & 7];
      let lv: number;
      if (band) {
        lv = 3 + (A[k] * 0.9 + bt > 1.25 ? 1 : 0);
      } else {
        // depth: 0 at thin edges, 1 deep inside a shape. Light falls from the top.
        const dep = Bm[k], dS = dep * dep * (3 - 2 * dep);
        const tone = 0.2 + 0.5 * dS + 0.22 * (1 - y / H) + (kd === 1 ? 0.1 : 0);
        lv = Math.floor(tone * (L - 1) + bt); // ordered dither between neighbouring shades
        if (lv > L - 1 && bt > 0.82) lv = L;  // pale highlight only as rare specks
        if (lv > L - 1) lv = L - 1;
        if (bt < 0.07) lv = 0;                // a sprinkle of near-black particles inside shapes
        if (lv < 0) lv = 0;
      }
      const c = RAMP[lv];
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
    } else {
      const h = Bm[k] * 0.3;
      if (h < 0.012) continue;
      if (d[o + 3] < 8) { d[o] = hr; d[o + 1] = hg; d[o + 2] = hb; d[o + 3] = h * 200; }
      else { d[o] += (hr - d[o]) * h; d[o + 1] += (hg - d[o + 1]) * h; d[o + 2] += (hb - d[o + 2]) * h; }
    }
  }
  return img;
}