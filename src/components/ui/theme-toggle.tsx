"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { cn } from "./cn";
import { parseTheme, THEME_COOKIE, THEME_MAX_AGE, type Theme } from "./theme";

/*
 * Light / dark switch. The effective theme is: <html data-theme> when the visitor chose one,
 * otherwise the system preference. Clicking stores the opposite theme in the `cf_theme` cookie
 * (SameSite=Lax, 1 year) and flips data-theme right away; the server reads the cookie on the
 * next request, so there is never a flash. The icon is drawn by CSS from the active theme,
 * which keeps the server HTML and the first client render identical.
 */

const DARK_QUERY = "(prefers-color-scheme: dark)";

function readTheme(): Theme {
  const chosen = parseTheme(document.documentElement.dataset.theme);
  if (chosen) return chosen;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", cb);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener("change", cb);
  };
}

function applyTheme(next: Theme) {
  document.documentElement.dataset.theme = next;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${THEME_COOKIE}=${next}; Path=/; Max-Age=${THEME_MAX_AGE}; SameSite=Lax${secure}`;
  const meta = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
  meta.forEach((m) => {
    m.content = next === "light" ? "#f3f0e9" : "#0b0b0b";
    m.removeAttribute("media");
  });
  listeners.forEach((l) => l());
}

export function ThemeToggle({ className }: { className?: string }) {
  // null on the server and during hydration: the label stays neutral until the client knows.
  const theme = useSyncExternalStore<Theme | null>(subscribe, readTheme, () => null);
  const label = theme === null ? "Alternar tema claro e escuro" : theme === "dark" ? "Usar tema claro" : "Usar tema escuro";

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
    };
    if (reduce || !doc.startViewTransition) {
      applyTheme(next);
      return;
    }
    // The new theme opens as a circle centred on the button (clip-path on the new snapshot).
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const root = document.documentElement;
    root.classList.add("theme-switching");
    const vt = doc.startViewTransition(() => applyTheme(next));
    vt.ready
      .then(() => {
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
          { duration: 520, easing: "cubic-bezier(0.65, 0, 0.35, 1)", pseudoElement: "::view-transition-new(root)" },
        );
      })
      .catch(() => {});
    vt.finished.finally(() => root.classList.remove("theme-switching"));
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "group/theme relative inline-flex h-11 w-11 shrink-0 items-center justify-center text-ivory transition-colors duration-[160ms] hover:text-gold",
        className,
      )}
    >
      {/* Half-filled dial: the filled half swaps sides with the theme (CSS only). */}
      <svg width="20" height="20" viewBox="-12 -12 24 24" aria-hidden="true" focusable="false" className="overflow-visible">
        <circle r="8.25" fill="none" stroke="currentColor" strokeWidth="1.25" />
        <g className="theme-toggle-half transition-transform duration-[520ms] ease-[var(--ease-precise)] group-hover/theme:rotate-[20deg]">
          <path d="M0 -8.25 A8.25 8.25 0 0 1 0 8.25 Z" fill="currentColor" />
        </g>
        <path d="M0 -11.5V-10M0 10v1.5M-11.5 0H-10M10 0h1.5" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      </svg>
    </button>
  );
}
