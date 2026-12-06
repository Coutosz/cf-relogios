import { cn } from "./cn";

/**
 * House loader: a miniature dial whose seconds hand ticks around (steps of 6°).
 * Under prefers-reduced-motion the hand stands still and the label carries the meaning.
 */
export function Loader({ size = 28, label = "Carregando", className }: { size?: number; label?: string; className?: string }) {
  return (
    <span role="status" className={cn("inline-flex items-center gap-3", className)}>
      <svg width={size} height={size} viewBox="-20 -20 40 40" aria-hidden="true" className="shrink-0 text-mist">
        <circle r="17.5" fill="none" stroke="var(--color-line-strong)" strokeWidth="1" />
        {Array.from({ length: 12 }, (_, i) => {
          const t = (i / 12) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={Math.sin(t) * 13.5}
              y1={-Math.cos(t) * 13.5}
              x2={Math.sin(t) * 16}
              y2={-Math.cos(t) * 16}
              stroke={i === 0 ? "var(--color-gold)" : "currentColor"}
              strokeWidth={i % 3 === 0 ? 1.4 : 0.8}
            />
          );
        })}
        <g className="origin-center animate-loader-sweep" style={{ transformBox: "view-box" }}>
          <line x1="0" y1="4" x2="0" y2="-15" stroke="var(--color-gold)" strokeWidth="1" strokeLinecap="round" />
        </g>
        <circle r="1.6" fill="var(--color-gold)" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
}
