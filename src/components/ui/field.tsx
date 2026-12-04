import { useId, type InputHTMLAttributes, type ReactNode, type Ref, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "./cn";
import { AlertIcon, ChevronDownIcon } from "./icons";

/*
 * Form primitives. Every control is labelled, carries aria-invalid + aria-describedby
 * for hints and errors, and keeps a 48 px touch height. Errors are text + icon (never color alone).
 */

const control =
  "w-full border border-control bg-ink-3 text-ivory placeholder:text-mist/70 transition-[border-color,box-shadow,background-color] duration-[160ms] " +
  "hover:border-mist focus:border-gold focus:shadow-[0_0_0_1px_var(--color-gold)] focus:outline-none focus-visible:outline-none " +
  "disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-danger aria-[invalid=true]:focus:shadow-[0_0_0_1px_var(--color-danger)]";

type FieldShellProps = {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
  id?: string;
};

export function FieldShell({ label, hint, error, optional, className, children, id: idProp }: FieldShellProps) {
  const auto = useId();
  const id = idProp ?? `f${auto.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const hintId = hint ? `${id}-hint` : undefined;
  const errId = error ? `${id}-err` : undefined;
  const describedBy = [errId, hintId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="label flex items-baseline justify-between gap-3 text-mist">
        <span>{label}</span>
        {optional ? <span className="text-[0.625rem] normal-case tracking-normal text-mist/80">opcional</span> : null}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={errId} className="flex items-start gap-1.5 text-[0.8125rem] leading-snug text-danger">
          <AlertIcon size={15} className="mt-px shrink-0" />
          {error}
        </p>
      ) : null}
      {hint ? (
        <p id={hintId} className="text-[0.8125rem] leading-snug text-mist">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
  ref?: Ref<HTMLInputElement>;
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  id?: string;
  wrapperClassName?: string;
  trailing?: ReactNode;
};

export function Input({ label, hint, error, optional, id, wrapperClassName, className, trailing, ...props }: InputProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} optional={optional} id={id} className={wrapperClassName}>
      {(ids) => (
        <div className="relative">
          <input
            id={ids.id}
            aria-invalid={ids.invalid || undefined}
            aria-describedby={ids.describedBy}
            className={cn(control, "h-12 px-4 text-[0.9375rem]", trailing ? "pr-12" : "", className)}
            {...props}
          />
          {trailing ? <div className="absolute inset-y-0 right-0 flex items-center pr-3">{trailing}</div> : null}
        </div>
      )}
    </FieldShell>
  );
}

type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  id?: string;
  wrapperClassName?: string;
};

export function Textarea({ label, hint, error, optional, id, wrapperClassName, className, ...props }: TextareaProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} optional={optional} id={id} className={wrapperClassName}>
      {(ids) => (
        <textarea
          id={ids.id}
          aria-invalid={ids.invalid || undefined}
          aria-describedby={ids.describedBy}
          className={cn(control, "min-h-32 px-4 py-3 text-[0.9375rem] leading-relaxed", className)}
          {...props}
        />
      )}
    </FieldShell>
  );
}

type SelectProps = Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  id?: string;
  wrapperClassName?: string;
  children: ReactNode;
};

export function Select({ label, hint, error, optional, id, wrapperClassName, className, children, ...props }: SelectProps) {
  return (
    <FieldShell label={label} hint={hint} error={error} optional={optional} id={id} className={wrapperClassName}>
      {(ids) => (
        <div className="relative">
          <select
            id={ids.id}
            aria-invalid={ids.invalid || undefined}
            aria-describedby={ids.describedBy}
            className={cn(control, "h-12 appearance-none pl-4 pr-10 text-[0.9375rem]", className)}
            {...props}
          >
            {children}
          </select>
          <ChevronDownIcon size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-mist" />
        </div>
      )}
    </FieldShell>
  );
}

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  label: ReactNode;
  error?: string;
  id?: string;
  className?: string;
};

/** Custom-drawn checkbox (native input kept for semantics and keyboard support). */
export function Checkbox({ label, error, id: idProp, className, ...props }: CheckboxProps) {
  const auto = useId();
  const id = idProp ?? `c${auto.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const errId = error ? `${id}-err` : undefined;
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <label htmlFor={id} className="group flex cursor-pointer items-start gap-3 text-[0.875rem] leading-relaxed text-ivory/90">
        <span className="relative mt-0.5 inline-flex h-5 w-5 shrink-0">
          <input
            id={id}
            type="checkbox"
            aria-invalid={error ? true : undefined}
            aria-describedby={errId}
            className="peer absolute inset-0 h-5 w-5 cursor-pointer appearance-none border border-control bg-ink-3 transition-colors checked:border-gold checked:bg-gold focus-visible:outline-1 focus-visible:outline-offset-3 focus-visible:outline-gold aria-[invalid=true]:border-danger"
            {...props}
          />
          <svg
            viewBox="0 0 20 20"
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-5 w-5 scale-50 text-ink opacity-0 transition-[opacity,transform] duration-[160ms] peer-checked:scale-100 peer-checked:opacity-100"
          >
            <path d="m5 10.5 3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="1.8" />
          </svg>
        </span>
        <span>{label}</span>
      </label>
      {error ? (
        <p id={errId} className="flex items-start gap-1.5 pl-8 text-[0.8125rem] text-danger">
          <AlertIcon size={15} className="mt-px shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}
