import "server-only";
import { and, eq, lt } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { orders } from "@/server/db/schema";
import { appendNote } from "./format";
import { releaseOrderStock } from "./stock";

/**
 * Unpaid orders hold stock until `expiresAt` (settings.orderExpirationMinutes). This
 * moves overdue `pending_payment` orders to `expired` and releases their stock exactly
 * once. Orders flagged for review are left alone (a human decides).
 *
 * Called by `POST /api/cron/expire-orders` and lazily (admin orders page, checkout).
 */
export async function expireStaleOrders(now = new Date(), batchSize = 200): Promise<number> {
  const db = await getDb();
  const due = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.status, "pending_payment"), lt(orders.expiresAt, now), eq(orders.needsReview, false)))
    .orderBy(orders.expiresAt)
    .limit(batchSize);

  let expired = 0;
  for (const { id } of due) {
    if (await expireOrder(id, now)) expired++;
  }
  return expired;
}

/** Expires one order if it is still pending and overdue. Returns true when it changed. */
export async function expireOrder(orderId: string, now = new Date()): Promise<boolean> {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [o] = await tx
      .select({ status: orders.status, expiresAt: orders.expiresAt, needsReview: orders.needsReview, adminNotes: orders.adminNotes })
      .from(orders)
      .where(eq(orders.id, orderId))
      .for("update");
    if (!o || o.status !== "pending_payment" || o.expiresAt >= now || o.needsReview) return false;
    await tx
      .update(orders)
      .set({ status: "expired", adminNotes: appendNote(o.adminNotes, "Pedido expirado sem pagamento; estoque liberado.", now) })
      .where(eq(orders.id, orderId));
    await releaseOrderStock(tx, orderId);
    return true;
  });
}

let lastLazyRun = 0;

/** Cheap opportunistic expiration, at most once every 30 s per server instance. */
export async function maybeExpireStaleOrders(): Promise<void> {
  const now = Date.now();
  if (now - lastLazyRun < 30_000) return;
  lastLazyRun = now;
  try {
    await expireStaleOrders();
  } catch (error) {
    console.error("[orders] falha ao expirar pedidos:", error instanceof Error ? error.message : "erro");
  }
}
