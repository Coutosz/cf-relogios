import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { cn } from "./cn";
import { Loader } from "./loader";

export type ButtonVariant = "primary" | "gold" | "secondary" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

/*
 * Buttons: square, expanded capitals, one clear state change on hover (fill swaps to gold),
 * an arrow that advances one step. No gradients, no sheen.
 */
const base =
  "group/btn relative inline-flex select-none items-center justify-center gap-3 text-center leading-tight font-body font-semibold uppercase " +
  "stretch-ui tracking-[0.07em] transition-[background-color,color,border-color,transform,opacity] duration-[220ms] ease-[var(--ease-precise)] " +
  "active:translate-y-px disabled:pointer-events-none disabled:opacity-45 aria-disabled:pointer-events-none aria-disabled:opacity-45";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-ivory text-ink hover:bg-gold hover:text-ink",
  gold: "bg-gold text-ink hover:bg-ivory",
  secondary: "border border-line-strong text-ivory hover:border-ivory",
  ghost: "text-ivory hover:text-gold",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 py-2 text-tiny",
  md: "min-h-12 px-6 py-2.5 text-label",
  lg: "min-h-14 px-8 py-3 text-caption",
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

/** Icons in buttons advance a step on hover (transform only; reduced motion keeps them still). */
const iconMotion = "inline-flex transition-transform duration-[280ms] ease-[var(--ease-escape)] group-hover/btn:translate-x-1 motion-reduce:transform-none";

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
      {loading ? <Loader size={18} label={loadingLabel} /> : icon ? <span className="inline-flex">{icon}</span> : null}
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
      <span className="relative">{children}</span>
      {icon ? <span className={iconMotion}>{icon}</span> : null}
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
        "relative inline-flex h-11 w-11 shrink-0 items-center justify-center text-ivory transition-colors duration-[160ms] hover:text-gold disabled:opacity-40",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
