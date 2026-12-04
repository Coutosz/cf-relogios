"use server";

import type { CartQuote, QuoteRequest } from "@/lib/cart/types";
import { quoteCart } from "@/server/cart/quote";
import { clientIp, isRateLimited, rateLimit, rateLimitByIp } from "@/server/security/rate-limit";
import { lookupCepAddress, type CepAddress } from "@/server/shipping";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * SEC-15: coupon codes can be guessed through the quote. Each IP may try this many codes that
 * turn out invalid per window; after that, coupon codes from that IP are ignored (the quote is
 * still answered, as if without a coupon, with `coupon.status: "invalid"`). Not exported:
 * a "use server" module may only export async functions.
 */
const INVALID_COUPON_LIMIT = 15;
const INVALID_COUPON_WINDOW_MS = 15 * 60_000;
const COUPON_CODE_RE = /^[A-Za-z0-9_-]{1,40}$/;

/** Prices the cart on the server. The client sends only variant ids and quantities. */
export async function getCartQuote(input: QuoteRequest): Promise<ActionResult<CartQuote>> {
  const limit = await rateLimitByIp("quote", 120, 60_000);
  if (!limit.ok) return { ok: false, error: "Muitas requisições. Aguarde alguns segundos." };
  try {
    const code = typeof input?.couponCode === "string" ? input.couponCode.trim() : "";
    if (!code || !COUPON_CODE_RE.test(code)) return { ok: true, data: await quoteCart(input) };

    const couponKey = `coupon-invalid:${await clientIp()}`;
    if (isRateLimited(couponKey, INVALID_COUPON_LIMIT)) {
      const quote = await quoteCart({ ...input, couponCode: undefined });
      return { ok: true, data: { ...quote, coupon: { code: code.toUpperCase(), status: "invalid" } } };
    }
    const quote = await quoteCart(input);
    if (quote.coupon?.status === "invalid") rateLimit(couponKey, INVALID_COUPON_LIMIT, INVALID_COUPON_WINDOW_MS);
    return { ok: true, data: quote };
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
