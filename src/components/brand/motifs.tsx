import type { CSSProperties } from "react";

/*
 * Proprietary fine-line motifs of CF Relógios, all drawn from the vocabulary of a dial:
 *  - MinuteTrack: the chapter ring "unrolled" into a divider (60 ticks, longer every 5).
 *  - HandMark: the faceted dauphine hand used as the accent of the Ó in the wordmark.
 *  - DialArc: a large hairline arc with indices, used as a quiet background element.
 */

/** Horizontal minute-track divider. Pure CSS gradients: crisp at any width, no requests. */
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
        maskImage: "linear-gradient(90deg, transparent, #000 12%, #000 88%, transparent)",
        ...style,
      }}
    />
  );
}

/** The dauphine hand (two facets). Points to 1–2 o'clock by default. */
export function HandMark({ className, angle = 38 }: { className?: string; angle?: number }) {
  return (
    <svg viewBox="-8 -40 48 48" aria-hidden="true" className={className} focusable="false">
      <g transform={`rotate(${-angle})`}>
        <path d="M-5 0 L7 -2.6 L36 0 Z" fill="var(--color-gold-soft)" />
        <path d="M-5 0 L36 0 L7 2.6 Z" fill="var(--color-gold)" />
      </g>
    </svg>
  );
}

/** Large hairline dial arc with minute indices — decorative background element. */
export function DialArc({ className, ticks = 60 }: { className?: string; ticks?: number }) {
  const r = 480;
  const items = Array.from({ length: ticks }, (_, i) => {
    const t = (i / ticks) * Math.PI * 2;
    const major = i % 5 === 0;
    const r1 = r - (major ? 26 : 12);
    return (
      <line
        key={i}
        x1={Math.sin(t) * r1}
        y1={-Math.cos(t) * r1}
        x2={Math.sin(t) * r}
        y2={-Math.cos(t) * r}
        strokeWidth={major ? 1.4 : 0.8}
      />
    );
  });
  return (
    <svg viewBox="-500 -500 1000 1000" aria-hidden="true" className={className} focusable="false">
      <g stroke="currentColor" fill="none" vectorEffect="non-scaling-stroke">
        <circle r={r} strokeWidth={0.8} />
        <circle r={r - 60} strokeWidth={0.6} opacity={0.5} />
        {items}
      </g>
    </svg>
  );
}
