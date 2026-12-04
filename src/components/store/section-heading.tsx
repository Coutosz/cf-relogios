import type { ReactNode } from "react";
import { HandMark } from "@/components/brand/motifs";
import { cn } from "@/components/ui/cn";

/** Editorial section heading: micro eyebrow with the hand mark, serif title, optional lede and action. */
export function SectionHeading({
  eyebrow,
  title,
  lede,
  action,
  as: Tag = "h2",
  align = "left",
  className,
  id,
}: {
  eyebrow?: string;
  title: ReactNode;
  lede?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2" | "h3";
  align?: "left" | "center";
  className?: string;
  id?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        align === "center" ? "items-center text-center" : "md:flex-row md:items-end md:justify-between",
        className,
      )}
    >
      <div className={cn("max-w-2xl", align === "center" && "mx-auto")}>
        {eyebrow ? (
          <p className={cn("eyebrow flex items-center gap-2.5 text-gold", align === "center" && "justify-center")}>
            <HandMark className="h-3.5 w-3.5" />
            {eyebrow}
          </p>
        ) : null}
        <Tag id={id} className="mt-4 text-display-md">
          {title}
        </Tag>
        {lede ? <p className="mt-4 max-w-xl text-[1rem] leading-relaxed text-mist">{lede}</p> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
