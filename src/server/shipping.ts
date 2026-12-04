import "server-only";
import { and, eq } from "drizzle-orm";
import { onlyDigits, ufFromCep } from "@/lib/br";
import { getDb } from "@/server/db/client";
import { shippingRates } from "@/server/db/schema";

export type ShippingQuote =
  | { status: "ok"; uf: string; priceCents: number; deliveryEstimate: string | null }
  | { status: "unavailable"; reason: "invalid_cep" | "no_rate" };

/**
 * Shipping fee by destination state, from rates configured in the admin panel.
 * Designed to be replaced by a carrier integration (Correios / Melhor Envio)
 * behind the same function signature.
 */
export async function quoteShipping(cep: string): Promise<ShippingQuote> {
  const uf = ufFromCep(cep);
  if (!uf) return { status: "unavailable", reason: "invalid_cep" };
  const db = await getDb();
  const [rate] = await db
    .select()
    .from(shippingRates)
    .where(and(eq(shippingRates.uf, uf), eq(shippingRates.active, true)))
    .limit(1);
  if (!rate) return { status: "unavailable", reason: "no_rate" };
  return { status: "ok", uf, priceCents: rate.priceCents, deliveryEstimate: rate.deliveryEstimate };
}

export type CepAddress = { cep: string; street: string; district: string; city: string; uf: string };

/** Address autofill via ViaCEP (public API, no key). Server-side so the CSP stays strict. */
export async function lookupCepAddress(cep: string): Promise<CepAddress | null> {
  const digits = onlyDigits(cep);
  if (digits.length !== 8) return null;
  try {
    const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`, {
      signal: AbortSignal.timeout(4000),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Record<string, unknown>;
    if (data.erro) return null;
    const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 120) : "");
    const uf = str(data.uf);
    if (!/^[A-Z]{2}$/.test(uf)) return null;
    return {
      cep: digits,
      street: str(data.logradouro),
      district: str(data.bairro),
      city: str(data.localidade),
      uf,
    };
  } catch {
    return null;
  }
}
