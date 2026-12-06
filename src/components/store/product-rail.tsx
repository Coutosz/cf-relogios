"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/components/ui/cn";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/ui/icons";

/**
 * Horizontal shelf ("vitrine"): cards snap into place, the arrows move one screen at a time and
 * switch off at the ends. Touch and trackpads scroll it natively; the list itself is focusable,
 * so the keyboard can scroll it with the arrow keys. The cards are rendered on the server and
 * passed in as <li> children.
 */
export function ProductRail({
  id,
  title,
  action,
  label,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  action?: ReactNode;
  /** Accessible name of the scrollable list. */
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const measure = useCallback(() => {
    const el = list.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth - 2;
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft >= max });
  }, []);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      ro.disconnect();
    };
  }, [measure]);

  const go = (dir: 1 | -1) => {
    const el = list.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: reduce ? "auto" : "smooth" });
  };

  const arrow =
    "inline-flex size-11 items-center justify-center border border-line-strong text-ivory transition-[border-color,color,opacity] duration-[220ms] hover:border-ivory disabled:opacity-30 disabled:hover:border-line-strong";

  return (
    <section aria-labelledby={id} className={className}>
      <div className="sheet-frame flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <h2 id={id} className="caps-x text-display-md text-ivory">
          {title}
        </h2>
        <div className="flex items-center gap-5 whitespace-nowrap">
          {action}
          <div className="hidden gap-2 sm:flex">
            <button type="button" className={arrow} onClick={() => go(-1)} disabled={edges.start} aria-label="Ver anteriores">
              <ArrowLeftIcon size={18} />
            </button>
            <button type="button" className={arrow} onClick={() => go(1)} disabled={edges.end} aria-label="Ver próximos">
              <ArrowRightIcon size={18} />
            </button>
          </div>
        </div>
      </div>
      <div className="sheet-frame mt-8">
        <ul ref={list} tabIndex={0} aria-label={label} className={cn("rail focus-visible:outline-offset-4")}>
          {children}
        </ul>
      </div>
    </section>
  );
}
