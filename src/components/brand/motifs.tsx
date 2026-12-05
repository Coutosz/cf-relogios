import type { CSSProperties } from "react";

/** Rounds SVG coordinates so server and browser trig results serialize identically (no hydration mismatch). */
const fx = (n: number) => Math.round(n * 1000) / 1000;

/*
 * Fine-line motifs of CF Relógios, all drawn from the vocabulary of a dial:
 *  - MinuteTrack: the chapter ring "unrolled" into a ruler (60 ticks, longer every 5).
 *  - DegreeScale: a 0–360° ruler with a moving index (360° viewer).
 *  - DialArc: a large hairline dial with indices, used as a quiet background element.
 */

/** Horizontal minute-track ruler. Pure CSS gradients: crisp at any width, no requests. */
export function MinuteTrack({
  className,
  tone = "gold",
  style,
}: {
  className?: string;
  tone?: "gold" | "line";
  style?: CSSProperties;
}) {
  const color = tone === "gold" ? "var(--color-gold-deep)" : "var(--color-line-strong)";
  return (
    <div
      aria-hidden="true"
      className={className}
      style={{
        height: 9,
        backgroundImage: [
          `linear-gradient(${color}, ${color})`,
          `repeating-linear-gradient(90deg, ${color} 0 1px, transparent 1px 60px)`,
          `repeating-linear-gradient(90deg, ${color} 0 1px, transparent 1px 12px)`,
        ].join(","),
        backgroundSize: "100% 1px, 100% 9px, 100% 4px",
        backgroundPosition: "0 100%, 0 0, 0 100%",
        backgroundRepeat: "no-repeat",
        ...style,
      }}
    />
  );
}

/** Large hairline dial with minute indices — decorative background element. */
export function DialArc({ className, ticks = 60 }: { className?: string; ticks?: number }) {
  const r = 480;
  const items = Array.from({ length: ticks }, (_, i) => {
    const t = (i / ticks) * Math.PI * 2;
    const major = i % 5 === 0;
    const r1 = r - (major ? 26 : 12);
    return (
      <line
        key={i}
        x1={fx(Math.sin(t) * r1)}
        y1={fx(-Math.cos(t) * r1)}
        x2={fx(Math.sin(t) * r)}
        y2={fx(-Math.cos(t) * r)}
        strokeWidth={major ? 1.4 : 0.8}
      />
    );
  });
  return (
    <svg viewBox="-500 -500 1000 1000" aria-hidden="true" className={className} focusable="false">
      <g stroke="currentColor" fill="none">
        <circle r={r} strokeWidth={0.8} />
        <circle r={r - 60} strokeWidth={0.6} opacity={0.5} />
        {items}
      </g>
    </svg>
  );
}

/** Small baton index used as a bullet / accent (the same mark as the accent of the Ó). */
export function IndexMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true" focusable="false" className={className}>
      <rect x="4" y="0.5" width="2" height="9" transform="rotate(36 5 5)" fill="currentColor" />
    </svg>
  );
}
