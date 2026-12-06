import {
  MONO_F,
  MONO_F_SMALL,
  MONO_RING,
  MONO_RING_SMALL,
  MONO_TRACK,
  WORDMARK_ACCENT,
  WORDMARK_LETTERS,
  WORDMARK_VIEWBOX,
} from "./glyphs";

type Tone = "duo" | "mono";

/**
 * Logotype "CF RELÓGIOS" (Archivo, expanded width). The accent of the Ó is a baton index
 * pointing to one o'clock: gold in the "duo" tone; letters follow `currentColor`.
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
      <path d={WORDMARK_ACCENT} fill={tone === "duo" ? "var(--color-gold)" : "currentColor"} />
    </svg>
  );
}

/**
 * CF monogram drawn from a dial: the C is a chapter ring open between 01:30 and 04:30, the F is
 * made of a baton (stem), an index leaving through the opening and a hand pointing to 3.
 * `cut="small"` (≤ 32 px) drops the minute track and thickens the strokes.
 */
export function Monogram({
  className,
  tone = "duo",
  cut = "display",
  title = "CF Relógios",
  decorative = false,
}: {
  className?: string;
  tone?: Tone;
  cut?: "display" | "small";
  title?: string;
  decorative?: boolean;
}) {
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": title };
  const accent = tone === "duo" ? "var(--color-gold)" : "currentColor";
  return (
    <svg viewBox="-50 -50 100 100" className={className} {...a11y} focusable="false">
      {cut === "small" ? (
        <>
          <path d={MONO_RING_SMALL} fill={accent} />
          <path d={MONO_F_SMALL} fill="currentColor" />
        </>
      ) : (
        <>
          <path d={MONO_RING} fill={accent} />
          <path d={MONO_TRACK} fill={accent} />
          <path d={MONO_F} fill="currentColor" />
        </>
      )}
    </svg>
  );
}

/** Horizontal lockup: monogram + wordmark. */
export function Lockup({ className, tone = "duo" }: { className?: string; tone?: Tone }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className ?? ""}`} role="img" aria-label="CF Relógios">
      <Monogram decorative tone={tone} cut="small" className="h-[1.6em] w-[1.6em]" />
      <Wordmark decorative tone={tone} className="h-[0.78em] w-auto" />
    </span>
  );
}
