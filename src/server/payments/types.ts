/**
 * Payment provider contract. A provider hosts the checkout (we never see card data)
 * and is the only source of truth about a payment: notifications are just hints that
 * make us fetch the payment again from the provider API.
 */
export type ProviderName = "mercadopago" | "fake";

/** A payment as reported by the provider API, normalized (amount in integer cents). */
export type ProviderPayment = {
  id: string;
  /** Raw provider status, e.g. "approved", "pending", "rejected", "refunded". */
  status: string;
  statusDetail: string | null;
  amountCents: number | null;
  currency: string | null;
  /** e.g. "pix", "visa", "master", "account_money". */
  paymentMethodId: string | null;
  /** e.g. "bank_transfer" (PIX), "credit_card", "debit_card", "account_money". */
  paymentTypeId: string | null;
  /** Our order id, sent as `external_reference` when the checkout was created. */
  externalReference: string | null;
};

/** What a provider needs to open a hosted checkout for an order. */
export type CheckoutRequest = {
  orderId: string;
  orderNumber: number;
  totalCents: number;
  paymentMethod: "pix" | "card";
  /** Raw per-order access token (only used to build the return URL to the order page). */
  accessToken: string;
  expiresAt: Date;
  idempotencyKey: string;
  /** Max card installments (null = 1). Ignored for PIX. */
  maxInstallments: number | null;
};

export type CheckoutSession = {
  /** Provider-side id of the checkout (Mercado Pago: preference id). */
  reference: string;
  /** Where to send the customer to pay. */
  checkoutUrl: string;
};

export interface PaymentProvider {
  readonly name: ProviderName;
  createCheckout(order: CheckoutRequest): Promise<CheckoutSession>;
  /** Returns null when the payment does not exist at the provider. Throws on transient errors. */
  fetchPayment(paymentId: string): Promise<ProviderPayment | null>;
}

/** Raised for provider/network failures that are worth retrying later. */
export class PaymentProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "PaymentProviderError";
  }
}
