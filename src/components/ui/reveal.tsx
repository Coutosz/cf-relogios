import type { ElementType, ReactNode } from "react";
import { cn } from "./cn";

/**
 * Scroll reveal, CSS only (`.reveal` in globals.css): the element rises 18 px and fades in
 * while it enters the viewport, driven by `animation-timeline: view()` — no JavaScript, no
 * observer. Browsers without scroll-driven animations, and visitors who prefer reduced motion,
 * simply see the content. Nothing is ever hidden in the server HTML.
 */
export function Reveal({
  as: Tag = "div",
  className,
  children,
  delay: _delay, // eslint-disable-line @typescript-eslint/no-unused-vars -- kept for API compatibility
  ...rest
}: {
  as?: ElementType;
  className?: string;
  children: ReactNode;
  delay?: number;
} & Record<string, unknown>) {
  return (
    <Tag className={cn("reveal", className)} {...rest}>
      {children}
    </Tag>
  );
}
