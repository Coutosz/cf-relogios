/**
 * Pure rules that turn a provider payment into a decision about an order.
 * Kept free of I/O so they can be unit-tested exhaustively.
 */
import type { ProviderPayment } from "./types";

/**
 * - approved: money captured → the order can be marked as paid (after validation).
 * - pending: waiting (PIX not paid yet, card under review, authorized but not captured).
 * - failed: this payment attempt is over without money (rejected / cancelled).
 * - refunded: money went back to the buyer (refund or chargeback).
 * - disputed: buyer opened a dispute; needs a human.
 */
export type PaymentOutcome = "approved" | "pending" | "failed" | "refunded" | "disputed";

const STATUS_MAP: Record<string, PaymentOutcome> = {
  approved: "approved",
  pending: "pending",
  in_process: "pending",
  authorized: "pending",
  in_mediation: "disputed",
  rejected: "failed",
  cancelled: "failed",
  refunded: "refunded",
  charged_back: "refunded",
};

/** Maps a raw provider status (Mercado Pago vocabulary) to an outcome; null when unknown. */
export function mapProviderStatus(status: string): PaymentOutcome | null {
  return Object.hasOwn(STATUS_MAP, status) ? STATUS_MAP[status]! : null;
}

export type PaymentMismatch = "reference" | "amount" | "currency" | "method";

export const MISMATCH_LABELS: Record<PaymentMismatch, string> = {
  reference: "referência do pedido",
  amount: "valor",
  currency: "moeda",
  method: "forma de pagamento",
};

/** True when the payment was made with PIX (Mercado Pago: method "pix", type "bank_transfer"). */
export function isPixPayment(p: Pick<ProviderPayment, "paymentMethodId" | "paymentTypeId">): boolean {
  return p.paymentMethodId === "pix" && p.paymentTypeId === "bank_transfer";
}

/**
 * Checks an approved payment against the order before it can confirm it.
 * - amount must match the server total to the cent, in BRL;
 * - a PIX order (which received the PIX discount) must have been paid with PIX;
 *   card orders were priced at full price, so any method the checkout allowed is fine.
 */
export function checkPaymentMatchesOrder(
  payment: ProviderPayment,
  order: { id: string; totalCents: number; paymentMethod: "pix" | "card" },
): PaymentMismatch[] {
  const problems: PaymentMismatch[] = [];
  if (payment.externalReference !== order.id) problems.push("reference");
  if (payment.amountCents === null || payment.amountCents !== order.totalCents) problems.push("amount");
  if (payment.currency !== "BRL") problems.push("currency");
  if (order.paymentMethod === "pix" && !isPixPayment(payment)) problems.push("method");
  return problems;
}

/** Converts a decimal amount from a provider API (e.g. 1290.5) to integer cents. */
export function toCents(amount: unknown): number | null {
  const n = typeof amount === "string" ? Number(amount) : amount;
  if (typeof n !== "number" || !Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}
