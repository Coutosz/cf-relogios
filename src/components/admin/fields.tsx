"use client";

import { useId, type ReactNode } from "react";
import { useAdminForm } from "./form";
import { buttonClass, inputClass } from "./styles";

type Base = { name: string; label: string; hint?: ReactNode; className?: string; required?: boolean };

function FieldShell({ id, label, hint, error, required, className, children }: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-xs font-medium uppercase tracking-wider text-mist">
        {label}
        {required ? <span aria-hidden="true" className="text-gold"> *</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 text-xs text-mist">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function useField(name: string, hint?: ReactNode) {
  const id = useId();
  const { state } = useAdminForm();
  const error = state.fieldErrors?.[name];
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return { id, error, a11y: { "aria-invalid": error ? true : undefined, "aria-describedby": describedBy } as const };
}

export function TextField({
  type = "text",
  defaultValue,
  placeholder,
  inputMode,
  autoComplete,
  maxLength,
  step,
  min,
  max,
  ...base
}: Base & {
  type?: "text" | "email" | "password" | "number" | "url" | "datetime-local" | "search";
  defaultValue?: string | number | null;
  placeholder?: string;
  inputMode?: "text" | "decimal" | "numeric" | "email";
  autoComplete?: string;
  maxLength?: number;
  step?: string;
  min?: string | number;
  max?: string | number;
}) {
  const { id, error, a11y } = useField(base.name, base.hint);
  return (
    <FieldShell id={id} label={base.label} hint={base.hint} error={error} required={base.required} className={base.className}>
      <input
        id={id}
        name={base.name}
        type={type}
        defaultValue={defaultValue ?? undefined}
        placeholder={placeholder}
        inputMode={inputMode}
        autoComplete={autoComplete}
        maxLength={maxLength}
        step={step}
        min={min}
        max={max}
        required={base.required}
        className={inputClass}
        {...a11y}
      />
    </FieldShell>
  );
}

export function TextArea({ defaultValue, rows = 4, maxLength, ...base }: Base & { defaultValue?: string | null; rows?: number; maxLength?: number }) {
  const { id, error, a11y } = useField(base.name, base.hint);
  return (
    <FieldShell id={id} label={base.label} hint={base.hint} error={error} required={base.required} className={base.className}>
      <textarea
        id={id}
        name={base.name}
        rows={rows}
        maxLength={maxLength}
        defaultValue={defaultValue ?? undefined}
        required={base.required}
        className={inputClass}
        {...a11y}
      />
    </FieldShell>
  );
}

export function SelectField({
  options,
  defaultValue,
  ...base
}: Base & { options: { value: string; label: string }[]; defaultValue?: string | null }) {
  const { id, error, a11y } = useField(base.name, base.hint);
  return (
    <FieldShell id={id} label={base.label} hint={base.hint} error={error} required={base.required} className={base.className}>
      <select id={id} name={base.name} defaultValue={defaultValue ?? ""} required={base.required} className={inputClass} {...a11y}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldShell>
  );
}

export function Checkbox({ name, label, hint, defaultChecked, required, className }: Base & { defaultChecked?: boolean }) {
  const { id, error, a11y } = useField(name, hint);
  return (
    <div className={className}>
      <div className="flex items-start gap-2">
        <input
          id={id}
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          required={required}
          className="mt-0.5 size-4 accent-gold"
          {...a11y}
        />
        <label htmlFor={id} className="text-sm text-ivory">
          {label}
        </label>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="mt-1 pl-6 text-xs text-mist">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="mt-1 pl-6 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function FileField({ accept, ...base }: Base & { accept?: string }) {
  const { id, error, a11y } = useField(base.name, base.hint);
  return (
    <FieldShell id={id} label={base.label} hint={base.hint} error={error} required={base.required} className={base.className}>
      <input
        id={id}
        name={base.name}
        type="file"
        accept={accept}
        required={base.required}
        className="block w-full text-sm text-mist file:mr-3 file:border file:border-line file:bg-ink-3 file:px-3 file:py-1.5 file:text-ivory"
        {...a11y}
      />
    </FieldShell>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  name,
  value,
  className = "",
}: {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  name?: string;
  value?: string;
  className?: string;
}) {
  const { pending } = useAdminForm();
  return (
    <button type="submit" name={name} value={value} disabled={pending} aria-disabled={pending} className={`${buttonClass(variant)} ${className}`}>
      {pending ? "Salvando…" : children}
    </button>
  );
}
