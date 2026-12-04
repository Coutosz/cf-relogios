import "server-only";
import type { PaymentProvider, ProviderPayment } from "./types";

/**
 * LOCAL TEST DOUBLE — never a real payment. Sends the customer to /pagamento-teste,
 * where QA chooses the outcome; the choice goes through the same `applyPaymentUpdate`
 * core as real webhooks. Blocked in production by `env()` and by `getPaymentProvider()`.
 */
export const fakeProvider: PaymentProvider = {
  name: "fake",
  async createCheckout(order) {
    return {
      reference: `fake-pref-${order.orderId}`,
      checkoutUrl: fakeCheckoutPath(order.orderId, order.accessToken),
    };
  },
  async fetchPayment() {
    return null; // the fake has no remote state
  },
};

export function fakeCheckoutPath(orderId: string, token: string) {
  return `/pagamento-teste/${orderId}?t=${encodeURIComponent(token)}`;
}

export type FakeDecision = "approve" | "reject" | "pending" | "approve_wrong_amount";

/** Builds the payment a real provider would report for this decision. */
export function fakePayment(
  order: { id: string; totalCents: number; paymentMethod: "pix" | "card" },
  decision: FakeDecision,
): ProviderPayment {
  const pix = order.paymentMethod === "pix";
  return {
    id: `fake-${order.id}`,
    status: decision === "reject" ? "rejected" : decision === "pending" ? "pending" : "approved",
    statusDetail: decision === "reject" ? "cc_rejected_other_reason" : decision === "pending" ? "pending_waiting_transfer" : "accredited",
    amountCents: decision === "approve_wrong_amount" ? order.totalCents - 100 : order.totalCents,
    currency: "BRL",
    paymentMethodId: pix ? "pix" : "visa",
    paymentTypeId: pix ? "bank_transfer" : "credit_card",
    externalReference: order.id,
  };
}
