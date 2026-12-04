/** Money helpers. All amounts are integer cents in BRL. */

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 45000 → "R$ 450,00" */
export function formatBRL(cents: number): string {
  // Intl uses a non-breaking space after "R$", which keeps the symbol attached to the value.
  return brl.format(cents / 100);
}

/** Applies a basis-point rate (1000 bps = 10%) to an amount in cents, rounding half up. */
export function applyBps(amountCents: number, bps: number): number {
  return Math.round((amountCents * bps) / 10_000);
}

/** 1000 → "10%" ; 1250 → "12,5%" */
export function formatBps(bps: number): string {
  const pct = bps / 100;
  return `${pct.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/** Parses "1.290,50" / "1290.50" / "1290" (reais) into cents. Returns null when invalid. */
export function parseReaisToCents(input: string): number | null {
  const cleaned = input.replace(/[R$\s]/g, "");
  if (!cleaned) return null;
  let normalized = cleaned;
  if (cleaned.includes(",")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const cents = Math.round(Number(normalized) * 100);
  return Number.isSafeInteger(cents) ? cents : null;
}
