import "server-only";
import { env } from "@/server/env";
import { applyPaymentUpdate } from "./core";
import { getPaymentProvider } from "./index";
import { verifyMercadoPagoSignature } from "./signature";
import { PaymentProviderError } from "./types";

/**
 * Mercado Pago notification handler (framework-free so it can be unit tested).
 *
 *  401 — signature missing/invalid/stale (never processed)
 *  200 — processed, duplicate or ignored (unknown topic, unknown payment/order)
 *  503 — integration not configured (Mercado Pago retries later)
 *  500 — transient failure (provider API or database); Mercado Pago retries
 *
 * The notification body is never trusted: only the signed `data.id` is used, and the
 * payment is fetched again from the Mercado Pago API before anything changes.
 */
export async function handleMercadoPagoNotification(request: Request): Promise<Response> {
  const e = env();
  const secret = e.MERCADOPAGO_WEBHOOK_SECRET;
  if (e.PAYMENT_PROVIDER !== "mercadopago" || !secret || !e.MERCADOPAGO_ACCESS_TOKEN) {
    return json(503, { error: "not_configured" });
  }

  const url = new URL(request.url);
  const dataId = url.searchParams.get("data.id");
  // Legacy IPN calls (`?topic=…&id=…`) are unsigned and carry no `data.id`: acknowledge and ignore.
  if (!dataId) return json(200, { status: "ignored" });

  const check = verifyMercadoPagoSignature({
    signatureHeader: request.headers.get("x-signature"),
    requestId: request.headers.get("x-request-id"),
    dataId,
    secret,
  });
  if (!check.ok) {
    console.warn(`[webhook:mercadopago] assinatura rejeitada (${check.reason})`);
    return json(401, { error: "invalid_signature" });
  }

  const type = url.searchParams.get("type") ?? url.searchParams.get("topic") ?? (await readType(request));
  if (type !== "payment") return json(200, { status: "ignored" });

  const provider = getPaymentProvider();
  if (!provider || provider.name !== "mercadopago") return json(503, { error: "not_configured" });

  try {
    const payment = await provider.fetchPayment(dataId);
    if (!payment) return json(200, { status: "ignored" });
    const result = await applyPaymentUpdate("mercadopago", payment);
    console.info(
      `[webhook:mercadopago] pagamento ${payment.id} (${payment.status}) → ${result.outcome}` +
        (result.outcome === "applied" ? ` pedido ${result.orderId} ${result.status}${result.flagged ? " [revisão]" : ""}` : ""),
    );
    return json(200, { status: result.outcome });
  } catch (error) {
    console.error(
      "[webhook:mercadopago] falha transitória:",
      error instanceof PaymentProviderError ? error.message : error instanceof Error ? error.name : "erro",
    );
    return json(500, { error: "retry" });
  }
}

/** `type` from the JSON body (only used to skip other topics; never to change an order). */
async function readType(request: Request): Promise<string | null> {
  try {
    const text = await request.text();
    if (text.length > 16_384) return null;
    const body = JSON.parse(text) as { type?: unknown; topic?: unknown };
    const type = body.type ?? body.topic;
    return typeof type === "string" ? type : null;
  } catch {
    return null;
  }
}

function json(status: number, body: Record<string, string>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
