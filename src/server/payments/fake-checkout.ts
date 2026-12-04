import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { orders, type OrderStatus } from "@/server/db/schema";
import { env } from "@/server/env";
import { formatOrderNumber, UUID_RE } from "@/server/orders/format";
import { safeEqual, sha256 } from "@/server/security/crypto";

export type FakeCheckoutOrder = {
  id: string;
  number: string;
  status: OrderStatus;
  paymentMethod: "pix" | "card";
  totalCents: number;
  expiresAt: Date;
};

/** The local test double only exists outside production. */
export function fakeCheckoutEnabled(): boolean {
  return env().NODE_ENV !== "production";
}

/** Loads a fake-provider order for the test payment page (token checked in constant time). */
export async function getFakeCheckoutOrder(orderId: string, token: string): Promise<FakeCheckoutOrder | null> {
  if (!fakeCheckoutEnabled()) return null;
  if (!UUID_RE.test(orderId) || !/^[A-Za-z0-9_-]{20,128}$/.test(token)) return null;
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
  if (!order || order.paymentProvider !== "fake" || !safeEqual(order.accessTokenHash, sha256(token))) return null;
  return {
    id: order.id,
    number: formatOrderNumber(order.number),
    status: order.status,
    paymentMethod: order.paymentMethod,
    totalCents: order.totalCents,
    expiresAt: order.expiresAt,
  };
}
