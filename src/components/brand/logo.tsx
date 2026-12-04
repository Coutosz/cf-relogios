import { useId } from "react";
import {
  MONO_C,
  MONO_C_SMALL,
  MONO_F,
  MONO_F_SMALL,
  MONO_RING,
  WORDMARK_HAND,
  WORDMARK_LETTERS,
  WORDMARK_VIEWBOX,
} from "./glyphs";

type Tone = "duo" | "mono";

/**
 * Logotype "CF RELÓGIOS". The accent of the Ó is a faceted watch hand — in the "duo"
 * tone it is champagne gold, the letters follow `currentColor`.
 */
export function Wordmark({
  className,
  tone = "duo",
  title = "CF Relógios",
  decorative = false,
}: {
  className?: string;
  tone?: Tone;
  title?: string;
  decorative?: boolean;
}) {
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": title };
  return (
    <svg viewBox={WORDMARK_VIEWBOX} className={className} {...a11y} focusable="false">
      <path d={WORDMARK_LETTERS} fill="currentColor" />
      <path d={WORDMARK_HAND[0]} fill={tone === "duo" ? "var(--color-gold-soft)" : "currentColor"} />
      <path d={WORDMARK_HAND[1]} fill={tone === "duo" ? "var(--color-gold)" : "currentColor"} />
    </svg>
  );
}

const RING_PAD = 40;

/**
 * CF monogram inside a fine dial ring (indices at 12, 3, 6 and 9; doubled at 12).
 * `cut="small"` uses sturdier letterforms for ≤ 32 px.
 */
export function Monogram({
  className,
  tone = "duo",
  cut = "display",
  ring = true,
  title = "CF Relógios",
  decorative = false,
}: {
  className?: string;
  tone?: Tone;
  cut?: "display" | "small";
  ring?: boolean;
  title?: string;
  decorative?: boolean;
}) {
  const maskId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const { cx, cy, r } = MONO_RING;
  const c = cut === "small" ? MONO_C_SMALL : MONO_C;
  const f = cut === "small" ? MONO_F_SMALL : MONO_F;
  const size = r + RING_PAD;
  const accent = tone === "duo" ? "var(--color-gold)" : "currentColor";
  const ringWidth = cut === "small" ? 46 : 16;
  const gap = cut === "small" ? 120 : 95;
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": title };
  const tick = (deg: number, offset = 0) => {
    const t = (deg * Math.PI) / 180;
    const len = cut === "small" ? 150 : 90;
    const r1 = r - len;
    const r2 = r - ringWidth / 2;
    const ox = Math.cos(t) * offset;
    const oy = Math.sin(t) * offset;
    return (
      <line
        key={`${deg}-${offset}`}
        x1={cx + Math.sin(t) * r1 + ox}
        y1={cy - Math.cos(t) * r1 + oy}
        x2={cx + Math.sin(t) * r2 + ox}
        y2={cy - Math.cos(t) * r2 + oy}
        stroke={accent}
        strokeWidth={ringWidth}
      />
    );
  };
  return (
    <svg
      viewBox={ring ? `${cx - size} ${cy - size} ${size * 2} ${size * 2}` : `${cx - r * 0.72} ${cy - r * 0.86} ${r * 1.44} ${r * 1.72}`}
      className={className}
      {...a11y}
      focusable="false"
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x={cx - size} y={cy - size} width={size * 2} height={size * 2}>
          <rect x={cx - size} y={cy - size} width={size * 2} height={size * 2} fill="#fff" />
          <path d={f} fill="#000" stroke="#000" strokeWidth={gap} strokeLinejoin="round" />
        </mask>
      </defs>
      {ring ? (
        <g>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke={accent} strokeWidth={ringWidth} />
          {cut === "small" ? null : [tick(0, -34), tick(0, 34), tick(90), tick(180), tick(270)]}
        </g>
      ) : null}
      <path d={c} fill="currentColor" mask={`url(#${maskId})`} />
      <path d={f} fill="currentColor" />
    </svg>
  );
}

/** Stacked lockup: monogram above the wordmark. */
export function Lockup({ className, tone = "duo" }: { className?: string; tone?: Tone }) {
  return (
    <div className={className} role="img" aria-label="CF Relógios">
      <Monogram decorative tone={tone} className="mx-auto h-14 w-14" />
      <Wordmark decorative tone={tone} className="mx-auto mt-5 h-4 w-auto" />
    </div>
  );
}
