/** Order display helpers (pure). */

/** 123 → "CF-000123" */
export function formatOrderNumber(n: number): string {
  return `CF-${String(n).padStart(6, "0")}`;
}

/** "CF-000123" / "cf000123" / "#123" / "123" → 123; null when it is not an order number. */
export function parseOrderNumber(input: string): number | null {
  const m = /^\s*(?:cf-?|#)?0*(\d{1,9})\s*$/i.exec(input);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "pedro@gmail.com" → "pe***@gmail.com" */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  const local = email.slice(0, at);
  return `${local.slice(0, Math.min(2, local.length))}***${email.slice(at)}`;
}

/** "01310100" → "01310-***" */
export function maskCep(cep: string): string {
  const d = cep.replace(/\D/g, "");
  return d.length === 8 ? `${d.slice(0, 5)}-***` : "***";
}

/** Appends a dated line to the admin notes of an order. */
export function appendNote(existing: string | null, note: string, now = new Date()): string {
  const stamp = now.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const line = `[${stamp}] ${note}`;
  return existing ? `${existing}\n${line}` : line;
}
