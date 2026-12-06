/**
 * Light / dark theme preference (shared by the server root layout and the client toggle).
 *
 * Without a cookie the site follows `prefers-color-scheme` purely in CSS. When the visitor
 * uses the toggle, the choice is stored in a first-party, functional cookie so the server can
 * render `<html data-theme>` on the next request (no flash, no inline script).
 */
export const THEME_COOKIE = "cf_theme";
export const THEME_MAX_AGE = 60 * 60 * 24 * 365; // 1 year

export type Theme = "light" | "dark";

export function parseTheme(value: string | undefined | null): Theme | null {
  return value === "light" || value === "dark" ? value : null;
}
