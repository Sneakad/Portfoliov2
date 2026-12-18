'use client';

import { useEffect, useRef, useState } from 'react';
import { BAYER, THEME, glow, observeVisible, onTheme, prefersReducedMotion, readAccent } from '@/lib/dither';
import type { TimelineSegment } from '@/data/home';

const ARROW =
  'grid h-9 w-9 place-items-center border border-line bg-paper text-base transition-colors hover:bg-acc hover:text-coal disabled:opacity-35 disabled:hover:bg-paper disabled:hover:text-ink';

// Dither density per role ramps from sparse (oldest) to dense (newest); the last segment is the open "Next" slot.
const level = (i: number, roles: number) => 0.22 + (0.64 * i) / Math.max(1, roles - 1);

/**
 * One clean dithered block per role on a dark strip, denser = more recent.
 * The latest role starts selected (lit, with its readout below), so nobody misses that it's
 * interactive. Hovering a block or its label previews another role; clicking or tapping pins it.
 * Phones get ← → buttons by the readout, since the labels under the blocks don't fit there.
 */
export default function SignalStrip({ segments, start = 2022, end = 2027 }: { segments: TimelineSegment[]; start?: number; end?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const def = Math.max(0, segments.length - 2); // the latest real role (the last block is "Next")
  const hovRef = useRef(def);
  const [pinned, setPinned] = useState(def);
  const [hover, setHover] = useState(-1);
  const seg = hover >= 0 ? hover : pinned;
  useEffect(() => { hovRef.current = seg; }, [seg]); // the canvas loop reads this every frame
  const span = end - start;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    const reduced = prefersReducedMotion();
    let img: ImageData | null = null, raf = 0, visible = false, lastKey = '';
    const t0 = performance.now();
    const stopObs = observeVisible(cv, (v) => (visible = v));
    const ACC = readAccent(cv);
    const cell = 4;
    let cssW = cv.clientWidth, cssH = cv.clientHeight;
    const ro = new ResizeObserver(([en]) => { cssW = en.contentRect.width; cssH = en.contentRect.height; });
    ro.observe(cv);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const t = reduced ? 0 : (now - t0) / 1000;
      const W = Math.max(8, Math.round(cssW / cell)), H = Math.max(8, Math.round(cssH / cell));
      // the strip only changes 6×/s (marching outline) or on hover, so skip identical frames
      const key = `${W}x${H}:${Math.floor(t * 6)}:${hovRef.current}`;
      if (key === lastKey) return;
      lastKey = key;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; img = null; }
      if (!img) img = ctx.createImageData(W, H);
      const d = img.data, hov = hovRef.current, last = segments.length - 1;
      const starts = segments.map((g) => Math.round(((g.from - start) / span) * W));
      const blink = Math.floor(t * 2) % 2 === 0;
      // light: ink strip with paper dots, as before. Dark: night strip with soft dots so dense blocks don't glare.
      const BG = THEME.night, DOT = THEME.dark ? THEME.soft : THEME.snow;
      for (let x = 0; x < W; x++) {
        let i = 0;
        for (let k = 0; k < starts.length; k++) if (x >= starts[k]) i = k;
        const x0 = starts[i], x1 = i + 1 < starts.length ? starts[i + 1] : W, gap = i > 0 && x < x0 + 2;
        for (let y = 0; y < H; y++) {
          let c = BG;
          if (gap) c = BG;
          else if (i === last) {
            // open slot: marching dashed outline + blinking cursor
            const edge = y === 0 || y === H - 1 || x === x0 + 2 || x === W - 1;
            if (edge) c = (x + y + Math.floor(t * 6)) % 4 < 2 ? ACC : BG;
            else if (i === hov) c = (x + y) % 2 === 0 ? ACC : BG;
            else if (blink && x >= x0 + 5 && x <= x0 + 7 && y >= 4 && y <= H - 5) c = ACC;
          } else if (i === hov) c = ACC;
          else {
            const f = (x - x0) / Math.max(1, x1 - x0), L = level(i, last) + 0.08 * (f - 0.5);
            c = L > BAYER[y & 7][x & 7] ? DOT : BG;
          }
          const j = (y * W + x) * 4;
          d[j] = c[0]; d[j + 1] = c[1]; d[j + 2] = c[2]; d[j + 3] = 255;
        }
      }
      ctx.putImageData(glow(img), 0, 0);
      if (reduced) cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame(tick);
    // theme flip: force a redraw (reduced motion stopped its loop after the first frame)
    const offTheme = onTheme(() => {
      lastKey = '';
      if (reduced) { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
    });
    return () => { cancelAnimationFrame(raf); stopObs(); ro.disconnect(); offTheme(); };
  }, [segments, start, span]);

  const at = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const yr = start + Math.max(0, Math.min(0.9999, (e.clientX - r.left) / r.width)) * span;
    let idx = 0;
    segments.forEach((s, i) => { if (yr >= s.from) idx = i; });
    return idx;
  };
  // mouse: hover previews, click pins. Touch and pen: a tap pins.
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => { if (e.pointerType === 'mouse') setHover(at(e)); };
  const onDown = (e: React.PointerEvent<HTMLDivElement>) => { setPinned(at(e)); setHover(-1); };
  const onLeave = () => setHover(-1);

  const years = Array.from({ length: span }, (_, i) => start + i);
  const last = segments.length - 1;
  const step = (d: number) => { setHover(-1); setPinned((p) => Math.max(0, Math.min(last, p + d))); };
  const roleBtn = (i: number) => ({
    type: 'button' as const,
    'aria-pressed': i === pinned,
    onClick: () => { setPinned(i); setHover(-1); },
    onMouseEnter: () => setHover(i),
    onMouseLeave: () => setHover(-1),
    onFocus: () => setHover(i),
    onBlur: () => setHover(-1),
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3.5 border border-line bg-night px-4 pb-4 pt-4 text-snow md:px-6">
        <div onPointerMove={onMove} onPointerDown={onDown} onPointerLeave={onLeave} className="cursor-pointer touch-manipulation">
          <canvas
            ref={ref}
            role="img"
            aria-label={`Timeline from ${start}: ${last} blocks, one per role, each denser than the last, ending in an open slot marked Next.`}
            className="block h-16 w-full"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
        {/* desktop: each label sits under its block and works like the block */}
        <div className="relative hidden h-10 font-mono text-xs md:block">
          {segments.map((s, i) => {
            const on = i === seg, low = i % 2 === 1;
            return (
              <button
                key={s.label}
                {...roleBtn(i)}
                className="absolute cursor-pointer whitespace-nowrap border-l pl-1.5 text-left leading-[18px] outline-none hover:underline focus-visible:underline"
                style={{
                  left: `${((s.from - start) / span) * 100}%`,
                  top: low ? 20 : 0,
                  height: low ? 20 : 40,
                  borderColor: on ? 'var(--acc)' : '#3A3934',
                  color: on || i === last ? 'var(--acc)' : 'var(--snow)',
                }}
              >
                {s.label}
              </button>
            );
          })}
        </div>
        <div className="grid border-t border-[#3A3934] pt-2 font-mono text-[11px] text-[#8A8980]" style={{ gridTemplateColumns: `repeat(${span}, minmax(0, 1fr))` }}>
          {years.map((y) => <span key={y}>{y}</span>)}
        </div>
      </div>
      <div className="flex items-start gap-2.5 font-mono text-[13px]">
        <span className="mt-[7px] h-2 w-2 shrink-0 bg-ink" />
        <span className="flex-1" aria-live="polite">
          <span className="bg-acc px-1.5 py-0.5 leading-[1.9] text-coal [box-decoration-break:clone]">{segments[seg].readout}</span>
        </span>
        {/* phones: step through the roles (tapping the strip works too) */}
        <span className="flex shrink-0 gap-1.5 md:hidden">
          <button type="button" aria-label="Previous role" disabled={pinned === 0} onClick={() => step(-1)} className={ARROW}>←</button>
          <button type="button" aria-label="Next role" disabled={pinned === last} onClick={() => step(1)} className={ARROW}>→</button>
        </span>
      </div>
    </div>
  );
}
