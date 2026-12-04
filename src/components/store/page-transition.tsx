import { ViewTransition, type ReactNode } from "react";

/**
 * Wraps a page's content so route changes crossfade with a slight rise (`.page` in globals.css).
 * Lives in each page (not the layout): layouts persist, so enter/exit would never fire there.
 * `default="none"` keeps unrelated transitions (form actions, refreshes) from animating the page.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page" exit="page" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
