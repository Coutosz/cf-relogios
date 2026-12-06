"use client";

import { useEffect } from "react";

/**
 * Keeps a one-line display word (`.hero-word`) exactly as wide as its container with any
 * typeface. The CSS sizes the word from the `--hero-fit` token (its advance width in em, so
 * the server HTML is already right); once the fonts are ready this measures the real advance
 * of the text and, if the token is off by more than 1 %, writes the measured value to `--fit`
 * on the element. Swapping the face therefore never clips or under-fills the word. Renders
 * nothing; without JavaScript the token value is used.
 */
export function FitWord({ targetId }: { targetId: string }) {
  useEffect(() => {
    const el = document.getElementById(targetId);
    if (!el) return;
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const style = getComputedStyle(el);
      const size = parseFloat(style.fontSize);
      const current = parseFloat(style.getPropertyValue("--fit")) || parseFloat(style.getPropertyValue("--hero-fit"));
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const text = walker.nextNode();
      if (!size || !current || !text) return;
      const range = document.createRange();
      range.selectNodeContents(text);
      const advance = range.getBoundingClientRect().width / size; // glyph box only, unaffected by transforms' translate
      if (advance > 0 && Math.abs(advance - current) / current > 0.01) {
        el.style.setProperty("--fit", (advance * 1.005).toFixed(3));
      }
    };

    void document.fonts.ready.then(measure);
    return () => {
      cancelled = true;
    };
  }, [targetId]);

  return null;
}
