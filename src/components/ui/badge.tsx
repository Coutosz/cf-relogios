import type { ReactNode } from "react";
import { cn } from "./cn";

type Tone = "gold" | "neutral" | "muted" | "success" | "danger";

const tones: Record<Tone, string> = {
  gold: "border-gold/60 text-gold",
  neutral: "border-line-strong text-ivory",
  muted: "border-line text-mist",
  success: "border-success/60 text-success",
  danger: "border-danger/60 text-danger",
};

/** Small mono tag with a hairline border (reads like a stamp on a technical sheet). */
export function Badge({ children, tone = "neutral", className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 border px-2 font-mono text-[0.65625rem] uppercase leading-none tracking-[0.06em] whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
