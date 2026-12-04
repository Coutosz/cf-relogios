/**
 * Parsing helpers for admin forms (FormData → typed values). Pure functions, no I/O.
 * Money is typed in reais ("1.290,50") and stored in cents; percentages are typed as
 * "10" or "12,5" and stored in basis points.
 */
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { parseReaisToCents } from "@/lib/money";

export const ok = (message: string): AdminFormState => ({ status: "success", message });
export const fail = (message: string, fieldErrors?: Record<string, string>): AdminFormState => ({
  status: "error",
  message,
  fieldErrors,
});

export function fromZod(error: z.ZodError, message = "Revise os campos destacados."): AdminFormState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return fail(message, fieldErrors);
}

/** Text value of a field (files and missing fields become ""). */
export function field(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === "string" ? v : "";
}

export const checkbox = (fd: FormData, name: string) => fd.get(name) === "on";

/** Required/optional money in reais → cents. */
export const zMoney = (label: string) =>
  z.string().trim().transform((v, ctx) => {
    const cents = parseReaisToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label}: use o formato 1.290,00.` });
      return z.NEVER;
    }
    return cents;
  });

export const zOptionalMoney = (label: string) =>
  z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const cents = parseReaisToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: `${label}: use o formato 1.290,00.` });
      return z.NEVER;
    }
    return cents;
  });

/** "10" / "12,5" / "12.5" → basis points (1250). */
export function parsePercentToBps(input: string): number | null {
  const normalized = input.trim().replace("%", "").replace(",", ".");
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return null;
  return Math.round(Number(normalized) * 100);
}

export const zOptionalInt = (label: string, min: number, max: number) =>
  z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v);
    if (!Number.isInteger(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: `${label}: informe um número inteiro entre ${min} e ${max}.` });
      return z.NEVER;
    }
    return n;
  });

export const zInt = (label: string, min: number, max: number) =>
  z.string().trim().transform((v, ctx) => {
    const n = Number(v);
    if (!v || !Number.isInteger(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: `${label}: informe um número inteiro entre ${min} e ${max}.` });
      return z.NEVER;
    }
    return n;
  });

export const zOptionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => (v ? v : null));

export const zSlug = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Informe o endereço (slug).")
  .max(120, "Máximo de 120 caracteres.")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífens (ex.: relogio-ebano).");

/** "Relógio Ébano Nº 1" → "relogio-ebano-no-1" */
export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

/** Store time zone. Brazil (São Paulo) has no daylight saving time since 2019: UTC−03:00. */
const SP_OFFSET = "-03:00";

/** `<input type="datetime-local">` value (São Paulo time) → Date. */
export function parseDateTimeLocal(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const d = new Date(`${value}:00${SP_OFFSET}`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → `<input type="datetime-local">` value in São Paulo time. */
export function toDateTimeLocal(date: Date | null | undefined): string {
  if (!date) return "";
  const sp = new Date(date.getTime() - 3 * 3600_000);
  return sp.toISOString().slice(0, 16);
}

/** "1290.5" style string for money inputs (cents → "1.290,50"). */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function bpsToInput(bps: number): string {
  return (bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

/** True for a unique-constraint violation, whatever the driver wraps it in. */
export function isUniqueViolation(error: unknown): boolean {
  let e: unknown = error;
  for (let i = 0; i < 4 && e; i++) {
    if (typeof e === "object" && e !== null && (e as { code?: unknown }).code === "23505") return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

/** Formats a date in São Paulo time for tables. */
export function formatDateTime(date: Date | null | undefined): string {
  if (!date) return "—";
  return date.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}
