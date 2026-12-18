'use client';

import { useEffect, useRef, useState } from 'react';
import { observeVisible } from '@/lib/dither';
import WinIcon, { type WinKind } from './WinIcon';

export default function WinCard({ kind, badge, title, body, iconLabel }: { kind: WinKind; badge: string; title: string; body: string; iconLabel: string }) {
  const [hov, setHov] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const inView = useRef(false);

  // The icon celebrates while the card is on screen (on every device), so the motion is seen.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return observeVisible(el, (v) => { inView.current = v; setHov(v); });
  }, []);

  return (
    <article
      ref={ref}
      onPointerEnter={(e) => { if (e.pointerType !== 'touch') setHov(true); }}
      // touch: the in-view observer above drives it; a tap's instant enter/leave would cut it short
      onPointerLeave={(e) => { if (e.pointerType !== 'touch') setHov(inView.current); }}
      className="lift-card flex flex-col border border-line bg-paper"
    >
      <WinIcon kind={kind} active={hov} label={iconLabel} />
      <div className="flex flex-col gap-2.5 p-[22px]">
        <span className="self-start bg-acc px-[7px] py-[3px] font-mono text-[11px] uppercase tracking-[0.08em]">{badge}</span>
        <span className="font-pixel text-[30px] leading-[1.05]">{title}</span>
        <span className="text-base leading-normal text-body">{body}</span>
      </div>
    </article>
  );
}
