"use server";

import type { CheckoutInput, PlaceOrderResult } from "@/lib/checkout/schema";

/**
 * CONTRACT (owned by the Full-Stack Engineer agent — implementation pending):
 *
 * placeOrder(input):
 *  1. rate limit per IP; validate with `checkoutSchema`;
 *  2. re-quote the cart on the server (`quoteCart`) — prices, stock, coupon, shipping;
 *  3. reject if anything changed vs. what the customer saw (`cartChanged`) or a line lacks stock;
 *  4. in one transaction: create the order + items (snapshots), decrement stock atomically,
 *     increment coupon usage;
 *  5. create the hosted checkout at the payment provider with an idempotency key;
 *  6. return the provider redirect URL (or the order page for the local test double).
 */
export async function placeOrder(input: CheckoutInput): Promise<PlaceOrderResult> {
  void input;
  return { ok: false, error: "Checkout em implementação." };
}

/** Whether online payment is available (drives the checkout UI). */
export async function getPaymentAvailability(): Promise<{
  available: boolean;
  provider: "mercadopago" | "fake" | "none";
  sandbox: boolean;
}> {
  return { available: false, provider: "none", sandbox: false };
}
