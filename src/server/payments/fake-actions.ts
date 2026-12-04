"use server";

import { notFound, redirect } from "next/navigation";
import { rateLimitByIp } from "@/server/security/rate-limit";
import { applyPaymentUpdate } from "./core";
import { fakePayment, type FakeDecision } from "./fake";
import { getFakeCheckoutOrder } from "./fake-checkout";

const DECISIONS: FakeDecision[] = ["approve", "reject", "pending", "approve_wrong_amount"];

/**
 * LOCAL TEST DOUBLE: simulates the provider reporting a payment for an order created
 * with PAYMENT_PROVIDER=fake. Goes through the same `applyPaymentUpdate` core as the
 * Mercado Pago webhook (validation, idempotency, stock). 404 in production.
 */
export async function simulateFakePayment(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") ?? "");
  const token = String(formData.get("token") ?? "");
  const decision = String(formData.get("decision") ?? "") as FakeDecision;

  const limit = await rateLimitByIp("fake-payment", 60, 60_000);
  if (!limit.ok) throw new Error("Muitas requisições.");

  const order = await getFakeCheckoutOrder(orderId, token);
  if (!order || !DECISIONS.includes(decision)) notFound();

  await applyPaymentUpdate("fake", fakePayment(order, decision));
  redirect(`/pedido/${order.id}?t=${encodeURIComponent(token)}`);
}
