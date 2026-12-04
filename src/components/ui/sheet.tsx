"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "./cn";
import { CloseIcon } from "./icons";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Visible title (also the accessible name). */
  title: ReactNode;
  side?: "right" | "left" | "center" | "full";
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Extra content in the header row (e.g. a counter). */
  headerExtra?: ReactNode;
  closeLabel?: string;
};

/**
 * Drawer / dialog built on the native modal <dialog>:
 *  - showModal() makes the rest of the page inert (focus is trapped inside);
 *  - Esc and a click on the backdrop close it; focus returns to the trigger;
 *  - enter/exit animations are CSS only (see `.sheet` in globals.css).
 */
export function Sheet({
  open,
  onClose,
  title,
  side = "right",
  children,
  footer,
  className,
  headerExtra,
  closeLabel = "Fechar",
}: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = `sheet-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      const target = returnFocus.current;
      if (target && document.contains(target)) target.focus({ preventScroll: true });
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const onCancel = (e: Event) => {
      e.preventDefault(); // keep React state as the source of truth
      onClose();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => dialog.removeEventListener("cancel", onCancel);
  }, [onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      data-side={side}
      className={cn("sheet", className)}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <div className="flex items-baseline gap-3">
            <h2 id={titleId} className="font-serif text-[1.375rem] leading-tight">
              {title}
            </h2>
            {headerExtra}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-2 inline-flex h-11 w-11 items-center justify-center text-ivory transition-colors hover:text-gold"
            aria-label={closeLabel}
          >
            <CloseIcon size={20} />
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer ? <footer className="border-t border-line bg-ink-2 px-6 py-5">{footer}</footer> : null}
      </div>
    </dialog>
  );
}
