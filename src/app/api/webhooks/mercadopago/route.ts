import { handleMercadoPagoNotification } from "@/server/payments/webhook";

/** Mercado Pago notifications (Checkout Pro). See src/server/payments/webhook.ts. */
export async function POST(request: Request) {
  return handleMercadoPagoNotification(request);
}
