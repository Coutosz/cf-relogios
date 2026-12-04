"use server";

import type { CartQuote, QuoteRequest } from "@/lib/cart/types";
import { quoteCart } from "@/server/cart/quote";
import { rateLimitByIp } from "@/server/security/rate-limit";
import { lookupCepAddress, type CepAddress } from "@/server/shipping";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** Prices the cart on the server. The client sends only variant ids and quantities. */
export async function getCartQuote(input: QuoteRequest): Promise<ActionResult<CartQuote>> {
  const limit = await rateLimitByIp("quote", 120, 60_000);
  if (!limit.ok) return { ok: false, error: "Muitas requisições. Aguarde alguns segundos." };
  try {
    return { ok: true, data: await quoteCart(input) };
  } catch {
    return { ok: false, error: "Não foi possível atualizar o carrinho." };
  }
}

/** Address autofill from a CEP (ViaCEP), proxied by the server. */
export async function lookupCep(cep: string): Promise<ActionResult<CepAddress>> {
  const limit = await rateLimitByIp("cep", 30, 60_000);
  if (!limit.ok) return { ok: false, error: "Muitas consultas de CEP. Aguarde um instante." };
  if (typeof cep !== "string") return { ok: false, error: "CEP inválido." };
  const address = await lookupCepAddress(cep);
  return address ? { ok: true, data: address } : { ok: false, error: "CEP não encontrado." };
}
