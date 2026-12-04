import { env } from "@/server/env";
import { expireStaleOrders } from "@/server/orders/expiration";
import { hasBearerSecret } from "@/server/security/bearer";

/**
 * Expires unpaid orders and releases their stock.
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://…/api/cron/expire-orders
 * GET is accepted too (Vercel Cron sends GET with the same header).
 */
async function handle(request: Request) {
  const secret = env().CRON_SECRET;
  if (!secret) return Response.json({ error: "not_configured" }, { status: 503 });
  if (!hasBearerSecret(request, secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  try {
    const expired = await expireStaleOrders();
    return Response.json({ expired }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[cron] falha ao expirar pedidos:", error instanceof Error ? error.name : "erro");
    return Response.json({ error: "failed" }, { status: 500 });
  }
}

export const POST = handle;
export const GET = handle;
