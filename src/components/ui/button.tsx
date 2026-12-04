import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { Loader } from "./loader";

export type ButtonVariant = "primary" | "gold" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "group relative inline-flex select-none items-center justify-center gap-3 overflow-hidden whitespace-nowrap font-sans font-medium uppercase " +
  "tracking-[0.16em] transition-[background-color,color,border-color,transform,opacity] duration-[280ms] ease-luxe " +
  "active:scale-[0.985] disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-ivory text-ink hover:bg-gold",
  gold: "bg-gold text-ink hover:bg-gold-soft",
  secondary: "border border-line-strong text-ivory hover:border-ivory",
  ghost: "text-ivory hover:text-gold",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-5 text-[0.6875rem]",
  md: "h-12 px-7 text-[0.75rem]",
  lg: "h-14 px-9 text-[0.75rem]",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  block = false,
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  className?: string;
}) {
  return cn(base, variants[variant], variant === "ghost" ? "h-auto px-0" : sizes[size], block && "w-full", className);
}

/** A light sweep that crosses solid buttons on hover (transform only, disabled by reduced motion). */
function Sheen({ variant }: { variant: ButtonVariant }) {
  if (variant !== "primary" && variant !== "gold") return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -translate-x-full -skew-x-12 bg-gradient-to-r from-transparent via-white/40 to-transparent transition-transform duration-700 ease-luxe group-hover:translate-x-[520%]"
    />
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  block,
  loading,
  loadingLabel = "Processando",
  icon,
  className,
  children,
  type = "button",
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClasses({ variant, size, block, className })}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      <Sheen variant={variant} />
      {loading ? <Loader size={18} label={loadingLabel} /> : icon}
      <span className="relative">{children}</span>
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: ReactNode;
};

export function ButtonLink({ variant = "primary", size = "md", block, icon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, block, className })} {...props}>
      <Sheen variant={variant} />
      <span className="relative">{children}</span>
      {icon}
    </Link>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode };

/** Square 44 px touch target with an accessible label. */
export function IconButton({ label, children, className, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "relative inline-flex h-11 w-11 shrink-0 items-center justify-center text-ivory transition-[color,transform] duration-[160ms] hover:text-gold active:scale-95 disabled:opacity-40",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
