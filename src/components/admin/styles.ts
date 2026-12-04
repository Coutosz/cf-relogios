/** Class helpers shared by admin server and client components (no React here). */

export const inputClass =
  "w-full border border-line bg-ink px-3 py-2 text-sm text-ivory placeholder:text-mist/70 " +
  "focus:border-gold focus:outline-none focus-visible:ring-1 focus-visible:ring-gold aria-[invalid=true]:border-danger";

export function buttonClass(variant: "primary" | "secondary" | "danger" | "ghost" = "primary") {
  const base =
    "inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold uppercase tracking-widest transition " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-50";
  if (variant === "primary") return `${base} bg-gold text-ink hover:brightness-110`;
  if (variant === "danger") return `${base} border border-danger/70 text-danger hover:bg-danger/10`;
  if (variant === "ghost") return `${base} text-mist hover:text-ivory`;
  return `${base} border border-line text-ivory hover:border-mist`;
}

export const linkClass = "text-gold underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-gold";
