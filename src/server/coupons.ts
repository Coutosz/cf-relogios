import "server-only";
import { eq } from "drizzle-orm";
import type { PricingCoupon } from "@/lib/pricing";
import { getDb } from "@/server/db/client";
import { coupons } from "@/server/db/schema";

/**
 * Loads a coupon by code and checks the rules that do not depend on the cart
 * (active, validity window, usage limit). The minimum subtotal is checked by
 * the pricing engine. Returns null for unknown or unusable codes.
 */
export async function loadUsableCoupon(code: string | undefined | null): Promise<PricingCoupon | null> {
  const normalized = code?.trim().toUpperCase();
  if (!normalized) return null;
  const db = await getDb();
  const [row] = await db.select().from(coupons).where(eq(coupons.code, normalized)).limit(1);
  if (!row || !row.active) return null;
  const now = new Date();
  if (row.startsAt && row.startsAt > now) return null;
  if (row.endsAt && row.endsAt < now) return null;
  if (row.maxUses !== null && row.usedCount >= row.maxUses) return null;
  return { code: row.code, type: row.type, value: row.value, minSubtotalCents: row.minSubtotalCents };
}
