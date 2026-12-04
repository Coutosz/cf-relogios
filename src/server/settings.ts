import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import type { PricingRules } from "@/lib/pricing";
import { getDb } from "@/server/db/client";
import { storeSettings } from "@/server/db/schema";

export type StoreSettings = typeof storeSettings.$inferSelect;

/** Store settings row (id = 1), created with safe defaults if missing. Memoized per request. */
export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const db = await getDb();
  const rows = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  if (rows[0]) return rows[0];
  const [created] = await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing().returning();
  if (created) return created;
  const again = await db.select().from(storeSettings).where(eq(storeSettings.id, 1)).limit(1);
  return again[0]!;
});

export function toPricingRules(s: StoreSettings): PricingRules {
  return {
    pixEnabled: s.pixEnabled,
    pixDiscountBps: s.pixDiscountBps,
    pixStacksWithCoupon: s.pixStacksWithCoupon,
    pixAppliesToShipping: s.pixAppliesToShipping,
    freeShippingThresholdCents: s.freeShippingThresholdCents,
  };
}

export async function getPricingRules(): Promise<PricingRules> {
  return toPricingRules(await getStoreSettings());
}
