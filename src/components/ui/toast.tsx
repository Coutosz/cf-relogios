"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { cn } from "./cn";
import { CheckIcon, CloseIcon, InfoIcon } from "./icons";

type Tone = "success" | "info" | "error";
type ToastItem = { id: number; title: string; description?: string; tone: Tone };

type ToastState = {
  items: ToastItem[];
  push: (t: Omit<ToastItem, "id">) => void;
  dismiss: (id: number) => void;
};

let seq = 0;
const useToasts = create<ToastState>()((set) => ({
  items: [],
  push: (t) => set((s) => ({ items: [...s.items.slice(-2), { ...t, id: ++seq }] })),
  dismiss: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
}));

/** Shows a short, non-blocking notification (also announced to screen readers). */
export function toast(title: string, options: { description?: string; tone?: Tone } = {}) {
  useToasts.getState().push({ title, description: options.description, tone: options.tone ?? "success" });
}

function ToastCard({ item }: { item: ToastItem }) {
  const dismiss = useToasts((s) => s.dismiss);
  useEffect(() => {
    const t = setTimeout(() => dismiss(item.id), 4200);
    return () => clearTimeout(t);
  }, [item.id, dismiss]);
  const Icon = item.tone === "success" ? CheckIcon : item.tone === "error" ? InfoIcon : InfoIcon;
  return (
    <div
      className={cn(
        "toast-card pointer-events-auto flex w-full items-start gap-3 border bg-ink-3/95 px-4 py-3.5 shadow-[0_18px_50px_-20px_rgba(0,0,0,0.9)] backdrop-blur",
        item.tone === "error" ? "border-danger/50" : "border-line-strong",
      )}
    >
      <Icon size={18} className={cn("mt-0.5 shrink-0", item.tone === "error" ? "text-danger" : "text-gold")} />
      <div className="min-w-0 flex-1">
        <p className="text-[0.875rem] text-ivory">{item.title}</p>
        {item.description ? <p className="mt-0.5 text-[0.8125rem] text-mist">{item.description}</p> : null}
      </div>
      <button
        type="button"
        onClick={() => dismiss(item.id)}
        className="-mr-1 -mt-0.5 inline-flex h-7 w-7 items-center justify-center text-mist hover:text-ivory"
        aria-label="Fechar aviso"
      >
        <CloseIcon size={16} />
      </button>
    </div>
  );
}

/** Live region + visual stack. Mounted once in the store layout. */
export function Toaster() {
  const items = useToasts((s) => s.items);
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      role="status"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-[70] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[22rem] sm:items-stretch"
    >
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}
