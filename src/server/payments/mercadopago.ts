import "server-only";
import { formatOrderNumber } from "@/server/orders/format";
import { toCents } from "./status";
import { PaymentProviderError, type CheckoutRequest, type PaymentProvider, type ProviderPayment } from "./types";

/**
 * Mercado Pago Checkout Pro over the REST API (no SDK):
 *  - POST /checkout/preferences  → hosted checkout (init_point / sandbox_init_point)
 *  - GET  /v1/payments/{id}      → authoritative payment state (used by the webhook)
 * Card data is typed on Mercado Pago's page; it never touches this server.
 */
const API = "https://api.mercadopago.com";
const TIMEOUT_MS = 10_000;

/** Payment types hidden in the checkout. "account_money" cannot be excluded (Mercado Pago rule). */
const EXCLUDED_FOR_PIX = ["credit_card", "debit_card", "ticket", "prepaid_card", "atm"];
const EXCLUDED_FOR_CARD = ["bank_transfer", "ticket", "atm"];

export type MercadoPagoConfig = {
  accessToken: string;
  /** Public origin of the store, without trailing slash. */
  siteUrl: string;
  sandbox: boolean;
  fetchImpl?: typeof fetch;
};

/** Public HTTPS origin? Mercado Pago only calls/redirects to public HTTPS URLs (not localhost). */
export function isPublicHttps(siteUrl: string): boolean {
  try {
    const url = new URL(siteUrl);
    return url.protocol === "https:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  } catch {
    return false;
  }
}

/** Request body for POST /checkout/preferences (exported for tests). */
export function buildPreferenceBody(order: CheckoutRequest, siteUrl: string, now = new Date()) {
  const orderUrl = `${siteUrl}/pedido/${order.orderId}?t=${encodeURIComponent(order.accessToken)}`;
  const publicHttps = isPublicHttps(siteUrl);
  const installments = order.paymentMethod === "card" ? Math.min(Math.max(order.maxInstallments ?? 1, 1), 24) : 1;
  const excluded = order.paymentMethod === "pix" ? EXCLUDED_FOR_PIX : EXCLUDED_FOR_CARD;

  return {
    items: [
      {
        id: formatOrderNumber(order.orderNumber),
        title: `Pedido ${formatOrderNumber(order.orderNumber)} — CF Relógios`,
        quantity: 1,
        currency_id: "BRL",
        unit_price: order.totalCents / 100,
      },
    ],
    external_reference: order.orderId,
    back_urls: { success: orderUrl, pending: orderUrl, failure: orderUrl },
    // Mercado Pago requires a public HTTPS URL for notifications and auto return.
    ...(publicHttps ? { notification_url: `${siteUrl}/api/webhooks/mercadopago`, auto_return: "approved" } : {}),
    payment_methods: {
      excluded_payment_types: excluded.map((id) => ({ id })),
      installments,
      default_installments: 1,
    },
    expires: true,
    expiration_date_from: now.toISOString(),
    expiration_date_to: order.expiresAt.toISOString(),
  };
}

type PreferenceResponse = { id?: unknown; init_point?: unknown; sandbox_init_point?: unknown };

type PaymentResponse = {
  id?: unknown;
  status?: unknown;
  status_detail?: unknown;
  transaction_amount?: unknown;
  currency_id?: unknown;
  payment_method_id?: unknown;
  payment_type_id?: unknown;
  external_reference?: unknown;
};

const str = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);

export function parsePaymentResponse(data: PaymentResponse): ProviderPayment | null {
  const id = typeof data.id === "number" || typeof data.id === "string" ? String(data.id) : null;
  const status = str(data.status);
  if (!id || !status) return null;
  return {
    id,
    status,
    statusDetail: str(data.status_detail),
    amountCents: toCents(data.transaction_amount),
    currency: str(data.currency_id),
    paymentMethodId: str(data.payment_method_id),
    paymentTypeId: str(data.payment_type_id),
    externalReference: str(data.external_reference),
  };
}

export function createMercadoPagoProvider(config: MercadoPagoConfig): PaymentProvider {
  const doFetch = config.fetchImpl ?? fetch;
  const auth = { Authorization: `Bearer ${config.accessToken}` };

  return {
    name: "mercadopago",

    async createCheckout(order) {
      let res: Response;
      try {
        res = await doFetch(`${API}/checkout/preferences`, {
          method: "POST",
          headers: { ...auth, "Content-Type": "application/json", "X-Idempotency-Key": order.idempotencyKey },
          body: JSON.stringify(buildPreferenceBody(order, config.siteUrl)),
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        });
      } catch {
        throw new PaymentProviderError("Falha de rede ao criar a preferência no Mercado Pago.");
      }
      if (!res.ok) throw new PaymentProviderError(`Mercado Pago recusou a preferência (HTTP ${res.status}).`, res.status);

      const data = (await res.json().catch(() => ({}))) as PreferenceResponse;
      const reference = str(data.id);
      const url = str(config.sandbox ? (data.sandbox_init_point ?? data.init_point) : data.init_point);
      if (!reference || !url || !url.startsWith("https://")) {
        throw new PaymentProviderError("Resposta inesperada do Mercado Pago ao criar a preferência.");
      }
      return { reference, checkoutUrl: url };
    },

    async fetchPayment(paymentId) {
      if (!/^\d{1,24}$/.test(paymentId)) return null;
      let res: Response;
      try {
        res = await doFetch(`${API}/v1/payments/${paymentId}`, {
          headers: auth,
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        });
      } catch {
        throw new PaymentProviderError("Falha de rede ao consultar o pagamento no Mercado Pago.");
      }
      if (res.status === 404) return null;
      if (!res.ok) throw new PaymentProviderError(`Mercado Pago respondeu HTTP ${res.status} ao consultar o pagamento.`, res.status);
      const data = (await res.json().catch(() => null)) as PaymentResponse | null;
      return data ? parsePaymentResponse(data) : null;
    },
  };
}
