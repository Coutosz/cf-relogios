"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/components/ui/cn";

/** Rounds SVG coordinates so server and browser trig results serialize identically (no hydration mismatch). */
const fx = (n: number) => Math.round(n * 1000) / 1000;

/*
 * Brasília time (America/Sao_Paulo), shared by every live dial on the page through ONE timer
 * aligned to the next whole second. Hydration-safe: the server snapshot is null, so the server
 * HTML shows a fixed-width placeholder and the client starts ticking after hydration.
 */

const fmt = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function now(): string {
  return fmt.format(new Date()); // "14:32:07"
}

let snapshot = "";
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();

function schedule() {
  timer = setTimeout(() => {
    snapshot = now();
    listeners.forEach((l) => l());
    schedule();
  }, 1000 - (Date.now() % 1000) + 5);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    snapshot = now();
    schedule();
  }
  return () => {
    listeners.delete(cb);
    if (!listeners.size && timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => snapshot || (snapshot = now());
const getServerSnapshot = () => "";

/** "hh:mm:ss" in Brasília, or "" on the server and during hydration. */
export function useBrasiliaTime(): string {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function parts(t: string) {
  const [h = 0, m = 0, s = 0] = t.split(":").map(Number);
  return { h, m, s };
}

/** Header clock: "BRASÍLIA 14:32:07" in mono, fixed width (no layout shift). */
export function HeaderClock({ className }: { className?: string }) {
  const t = useBrasiliaTime();
  return (
    <p className={cn("eyebrow flex items-center gap-2 whitespace-nowrap text-mist", className)}>
      <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-gold-deep" />
      <span>Brasília</span>
      <time className="num inline-block w-[8ch] text-ivory" suppressHydrationWarning aria-label={t ? `Horário de Brasília: ${t}` : undefined}>
        {t || "--:--:--"}
      </time>
    </p>
  );
}

/*
 * Live chapter ring drawn around the watch in the hero: a minute track whose three markers
 * show the current Brasília time — hour (short bar), minute (long hairline) and the second
 * (a gold index that ticks once per second, like a quartz movement).
 * Under reduced motion the second marker is hidden and the others jump without easing.
 */
export function LiveRing({ className }: { className?: string }) {
  const t = useBrasiliaTime();
  const { h, m, s } = parts(t);
  const live = t !== "";
  // Cumulative angles so the second marker never spins backwards at :00.
  const secAngle = (m * 60 + s) * 6;
  const minAngle = m * 6 + s * 0.1;
  const hourAngle = (h % 12) * 30 + m * 0.5;
  const ticks = Array.from({ length: 60 }, (_, i) => {
    const major = i % 5 === 0;
    const a = (i / 60) * Math.PI * 2;
    const r1 = major ? 84 : 88.5;
    return (
      <line
        key={i}
        x1={fx(Math.sin(a) * r1)}
        y1={fx(-Math.cos(a) * r1)}
        x2={fx(Math.sin(a) * 92)}
        y2={fx(-Math.cos(a) * 92)}
        strokeWidth={major ? 0.9 : 0.5}
      />
    );
  });
  const labels = [
    { a: 0, t: "60" },
    { a: 90, t: "15" },
    { a: 180, t: "30" },
    { a: 270, t: "45" },
  ];
  return (
    <svg viewBox="-120 -120 240 240" aria-hidden="true" focusable="false" className={cn("overflow-visible", className)}>
      <g fill="none" stroke="currentColor" vectorEffect="non-scaling-stroke">
        <circle r="96" strokeWidth="0.6" className="enter-stroke" style={{ ["--len" as string]: 604 }} />
        <circle r="78" strokeWidth="0.4" opacity="0.45" />
        <g className="enter-fade" style={{ ["--i" as string]: 3 }}>
          {ticks}
        </g>
        {/* Cardinal hairlines reaching outwards, like a measuring reticle. */}
        <path d="M0 -100V-116M100 0H116M0 100V116M-100 0H-116" strokeWidth="0.6" opacity="0.7" />
      </g>
      <g className="enter-fade num" style={{ ["--i" as string]: 4 }} fill="currentColor" fontSize="6.5" letterSpacing="0.4">
        {labels.map((l) => {
          const a = (l.a * Math.PI) / 180;
          return (
            <text key={l.t} x={fx(Math.sin(a) * 106)} y={fx(-Math.cos(a) * 106 + 2.3)} textAnchor="middle" opacity="0.7">
              {l.t}
            </text>
          );
        })}
      </g>
      {live ? (
        <g>
          <g style={{ transform: `rotate(${hourAngle}deg)` }} className="transition-transform duration-700 ease-[var(--ease-luxe)]">
            <line x1="0" y1="-82" x2="0" y2="-94" stroke="currentColor" strokeWidth="2.4" />
          </g>
          <g style={{ transform: `rotate(${minAngle}deg)` }} className="transition-transform duration-700 ease-[var(--ease-luxe)]">
            <line x1="0" y1="-70" x2="0" y2="-100" stroke="currentColor" strokeWidth="0.9" />
          </g>
          <g
            style={{ transform: `rotate(${secAngle}deg)` }}
            className="transition-transform duration-[220ms] ease-[var(--ease-escape)] motion-reduce:hidden"
          >
            <path d="M0 -91 L-2.6 -100.5 L2.6 -100.5 Z" fill="var(--color-brass)" />
          </g>
        </g>
      ) : null}
    </svg>
  );
}

/*
 * 404 dial: hands stopped at 4:04, while the seconds hand keeps the real Brasília second.
 */
export function StoppedDial({ className }: { className?: string }) {
  const t = useBrasiliaTime();
  const { m, s } = parts(t);
  const secAngle = (m * 60 + s) * 6;
  const hour = 4 * 30 + 4 * 0.5;
  const minute = 4 * 6;
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden="true" focusable="false" className={className}>
      <g fill="none" stroke="currentColor">
        <circle r="92" strokeWidth="1" className="enter-stroke" style={{ ["--len" as string]: 580 }} />
        {Array.from({ length: 60 }, (_, i) => {
          const major = i % 5 === 0;
          const a = (i / 60) * Math.PI * 2;
          const r1 = major ? 74 : 80;
          return (
            <line
              key={i}
              x1={fx(Math.sin(a) * r1)}
              y1={fx(-Math.cos(a) * r1)}
              x2={fx(Math.sin(a) * 85)}
              y2={fx(-Math.cos(a) * 85)}
              strokeWidth={i === 0 ? 3 : major ? 1.6 : 0.6}
            />
          );
        })}
      </g>
      <g style={{ transform: `rotate(${hour}deg)` }}>
        <path d="M-3 12 L0 -46 L3 12 Z" fill="currentColor" />
      </g>
      <g style={{ transform: `rotate(${minute}deg)` }}>
        <path d="M-2 14 L0 -70 L2 14 Z" fill="currentColor" />
      </g>
      {t ? (
        <g
          style={{ transform: `rotate(${secAngle}deg)` }}
          className="transition-transform duration-[220ms] ease-[var(--ease-escape)] motion-reduce:hidden"
        >
          <line x1="0" y1="18" x2="0" y2="-78" stroke="var(--color-gold)" strokeWidth="1" />
          <circle r="3.2" fill="var(--color-gold)" />
        </g>
      ) : null}
      <circle r="2" fill="currentColor" />
    </svg>
  );
}
