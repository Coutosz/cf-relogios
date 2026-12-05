import { Archivo, JetBrains_Mono } from "next/font/google";

/*
 * TYPEFACES — the one place to swap them.
 *
 * Three roles, each exposed as a CSS variable on <html> and mapped to tokens in globals.css:
 *   display → --font-display-face → `--font-display` (headings, product names, buttons)
 *   body    → --font-body-face    → `--font-body`    (reading text, interface)
 *   mono    → --font-mono-face    → `--font-mono`    (prices, references, labels, the clock)
 * Components only use the tokens (`font-display`, `font-body`, `font-mono` and the classes
 * built on them); no component names a family.
 *
 * To change a face: swap the loader below (keep the `variable` name), then retune the
 * "Typeface metrics" block at the top of globals.css (width, weight, tracking, hero fit).
 * If body and display are the same family, leave `body` out: --font-body falls back to the
 * display face, so the files are downloaded once.
 *
 * Fonts are self-hosted by next/font (no runtime request to Google; CSP `font-src 'self'`).
 * Current faces, both under the SIL Open Font License 1.1:
 *   - Archivo (variable: weight + width axis "wdth" 62–125) for display and body;
 *   - JetBrains Mono for technical data.
 */
const display = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  style: ["normal"],
  variable: "--font-display-face",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal"],
  variable: "--font-mono-face",
  display: "swap",
});

/** Class names that declare the face variables; applied to <html> in the root layout. */
export const fontVariables = [display.variable, mono.variable].join(" ");
