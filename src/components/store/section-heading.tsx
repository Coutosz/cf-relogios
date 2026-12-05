import type { ReactNode } from "react";
import { cn } from "@/components/ui/cn";

/**
 * Page header for interior pages: mono index line, the title in expanded capitals rising out of
 * its own baseline (CSS only, ≈0.8 s, none under reduced motion), optional lede and extra content.
 */
export function PageHeader({
  eyebrow,
  title,
  lede,
  children,
  className,
  size = "lg",
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
  className?: string;
  size?: "md" | "lg";
}) {
  return (
    <header className={cn("pt-8 lg:pt-14", className)}>
      {eyebrow ? <p className="eyebrow flex flex-wrap items-center gap-x-2 gap-y-1 text-mist">{eyebrow}</p> : null}
      <h1 className={cn("caps-x mt-5 text-ivory", size === "lg" ? "text-display-lg" : "text-display-md")}>
        <span className="enter-mask">
          <span className="enter-type">{title}</span>
        </span>
      </h1>
      {lede ? <div className="enter-fade mt-5 max-w-2xl text-[1.0625rem] leading-relaxed text-mist">{lede}</div> : null}
      {children}
    </header>
  );
}

/**
 * Section heading of the technical sheet: a hairline, the section number and label in mono
 * ("01 — Coleção"), then the title in expanded capitals. Optional lede and action on the right.
 */
export function SectionHeading({
  index,
  eyebrow,
  title,
  lede,
  action,
  as: Tag = "h2",
  align = "left",
  className,
  id,
}: {
  /** Section number, e.g. "01". */
  index?: string;
  eyebrow?: string;
  title: ReactNode;
  lede?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  align?: "left" | "center";
  className?: string;
  id?: string;
}) {
  const center = align === "center";
  return (
    <div className={cn("relative", className)}>
      <span aria-hidden="true" className="reveal-rule absolute inset-x-0 top-0 block h-px bg-line-strong" />
      <div
        className={cn(
          "flex flex-col gap-6 pt-4",
          center ? "items-center text-center" : "md:flex-row md:items-end md:justify-between md:gap-10",
        )}
      >
        <div className={cn("min-w-0 max-w-3xl", center && "mx-auto")}>
          {eyebrow || index ? (
            <p className={cn("eyebrow flex items-center gap-2 text-mist", center && "justify-center")}>
              {index ? <span className="text-gold">{index}</span> : null}
              {index && eyebrow ? <span aria-hidden="true">—</span> : null}
              {eyebrow ? <span>{eyebrow}</span> : null}
            </p>
          ) : null}
          <Tag id={id} className="caps-x mt-5 text-display-md text-ivory">
            {title}
          </Tag>
          {lede ? <p className="mt-4 max-w-xl text-[1rem] leading-relaxed text-mist">{lede}</p> : null}
        </div>
        {action ? <div className="shrink-0 md:pb-1">{action}</div> : null}
      </div>
    </div>
  );
}
