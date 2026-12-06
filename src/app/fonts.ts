import { Archivo, JetBrains_Mono, Syncopate } from "next/font/google";

/*
 * TYPEFACES — the one place to swap them.
 *
 * Three roles, each exposed as a CSS variable on <html> and mapped to tokens in globals.css:
 *   display → --font-display-face → `--font-display` (wordmark, short titles, product names,
 *                                    navigation; only through .caps-x / .title-x / .display-xl
 *                                    / .kicker, never on body text or form fields)
 *   body    → --font-body-face    → `--font-body`    (paragraphs, forms, buttons, interface)
 *   mono    → --font-mono-face    → `--font-mono`    (prices, references, the clock, specs,
 *                                    section numbers)
 * Components only use the tokens (`font-display`, `font-body`, `font-mono` and the classes
 * built on them); no component names a family.
 *
 * To change a face: swap the loader below (keep the `variable` name), then retune the
 * "Typeface metrics" block at the top of globals.css (weight, tracking, hero fit) and the
 * display sizes in @theme. The wordmark outlines are generated from the display face by
 * tools/render/brand/build_logo.py (rerun it and build_assets.mjs).
 *
 * Fonts are self-hosted by next/font (no runtime request to Google; CSP `font-src 'self'`).
 * Current faces, all under the SIL Open Font License 1.1:
 *   - Syncopate 400/700 (display). Very wide; its lowercase is small caps, so display type is
 *     always set in capitals and kept to a few words;
 *   - Archivo (variable weight, normal width) for body and interface;
 *   - JetBrains Mono (variable weight) for technical data.
 */
const display = Syncopate({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal"],
  variable: "--font-display-face",
  display: "swap",
});

const body = Archivo({
  subsets: ["latin"],
  weight: "variable",
  style: ["normal"],
  variable: "--font-body-face",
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
export const fontVariables = [display.variable, body.variable, mono.variable].join(" ");
