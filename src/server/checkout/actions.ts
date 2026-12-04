"use server";

import type { CheckoutInput, PlaceOrderResult } from "@/lib/checkout/schema";
import { paymentAvailability } from "@/server/payments";
import { rateLimitByIp } from "@/server/security/rate-limit";
import { createOrderFromCheckout } from "./place-order";

/**
 * CONTRACT (owned by the Full-Stack Engineer agent):
 *
 * placeOrder(input):
 *  1. rate limit per IP; validate with `checkoutSchema`;
 *  2. re-quote the cart on the server (`quoteCart`) — prices, stock, coupon, shipping;
 *  3. reject if anything changed vs. what the customer saw (`cartChanged`; send the optional
 *     `expectedTotalCents` to also compare the total) or a line lacks stock;
 *  4. in one transaction: create the order + items (snapshots), decrement stock atomically,
 *     increment coupon usage;
 *  5. create the hosted checkout at the payment provider with an idempotency key;
 *  6. return the provider redirect URL (or the local test page for the fake provider).
 */
export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  const limit = await rateLimitByIp("checkout", 8, 10 * 60_000);
  if (!limit.ok) {
    return { ok: false, error: "Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente." };
  }
  try {
    return await createOrderFromCheckout(input);
  } catch (error) {
    console.error("[checkout] erro inesperado:", error instanceof Error ? error.name : "erro");
    return { ok: false, error: "Não foi possível concluir o pedido agora. Nenhum valor foi cobrado — tente novamente." };
  }
}

/** Whether online payment is available (drives the checkout UI). */
export async function getPaymentAvailability(): Promise<{
  available: boolean;
  provider: "mercadopago" | "fake" | "none";
  sandbox: boolean;
}> {
  return paymentAvailability();
}
