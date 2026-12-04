import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@/server/db/client";
import { coupons, orderItems, orders, productVariants } from "@/server/db/schema";

/**
 * Stock lifecycle of an order:
 *   created  → stock decremented in the same transaction as the order (stockReleased = false)
 *   expired / cancelled / payment failed / refunded before shipping
 *            → `releaseOrderStock` gives it back exactly once (stockReleased = true)
 *   late payment of a released order
 *            → `reserveOrderStock` tries to take it again (all-or-nothing)
 */

export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
export type DbOrTx = Db | Tx;

export class OutOfStockError extends Error {
  constructor(readonly variantId: number) {
    super("Estoque insuficiente.");
    this.name = "OutOfStockError";
  }
}

/** Atomic conditional decrement: succeeds only when enough stock is left. */
export async function takeStock(tx: DbOrTx, variantId: number, quantity: number): Promise<boolean> {
  const rows = await tx
    .update(productVariants)
    .set({ stock: sql`${productVariants.stock} - ${quantity}` })
    .where(and(eq(productVariants.id, variantId), gte(productVariants.stock, quantity)))
    .returning({ id: productVariants.id });
  return rows.length > 0;
}

async function giveStock(tx: DbOrTx, variantId: number, quantity: number) {
  await tx
    .update(productVariants)
    .set({ stock: sql`${productVariants.stock} + ${quantity}` })
    .where(eq(productVariants.id, variantId));
}

/**
 * Returns the order's items to stock — at most once per order, guarded by the
 * `stock_released` flag flipped with a conditional update. Also frees the coupon use.
 * Returns true when this call released the stock.
 */
export async function releaseOrderStock(tx: DbOrTx, orderId: string): Promise<boolean> {
  const [claimed] = await tx
    .update(orders)
    .set({ stockReleased: true })
    .where(and(eq(orders.id, orderId), eq(orders.stockReleased, false)))
    .returning({ couponCode: orders.couponCode, couponDiscountCents: orders.couponDiscountCents });
  if (!claimed) return false;

  const items = await tx
    .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    if (item.variantId !== null) await giveStock(tx, item.variantId, item.quantity);
  }
  if (claimed.couponCode && claimed.couponDiscountCents > 0) {
    await tx
      .update(coupons)
      .set({ usedCount: sql`greatest(${coupons.usedCount} - 1, 0)` })
      .where(eq(coupons.code, claimed.couponCode));
  }
  return true;
}

/**
 * Takes the stock of a released order again (late payment). All-or-nothing: when any
 * line is short, what was already taken is given back and false is returned.
 */
export async function reserveOrderStock(tx: DbOrTx, orderId: string): Promise<boolean> {
  const [order] = await tx
    .select({ stockReleased: orders.stockReleased, couponCode: orders.couponCode, couponDiscountCents: orders.couponDiscountCents })
    .from(orders)
    .where(eq(orders.id, orderId));
  if (!order) return false;
  if (!order.stockReleased) return true;

  const items = await tx
    .select({ variantId: orderItems.variantId, quantity: orderItems.quantity })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));
  const taken: { variantId: number; quantity: number }[] = [];
  for (const item of items) {
    const ok = item.variantId !== null && (await takeStock(tx, item.variantId, item.quantity));
    if (!ok) {
      for (const t of taken) await giveStock(tx, t.variantId, t.quantity);
      return false;
    }
    taken.push({ variantId: item.variantId!, quantity: item.quantity });
  }
  await tx.update(orders).set({ stockReleased: false }).where(eq(orders.id, orderId));
  if (order.couponCode && order.couponDiscountCents > 0) {
    // The customer already paid with this coupon: count the use even past maxUses.
    await tx
      .update(coupons)
      .set({ usedCount: sql`${coupons.usedCount} + 1` })
      .where(eq(coupons.code, order.couponCode));
  }
  return true;
}
