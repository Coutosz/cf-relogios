import "server-only";
import { cache } from "react";
import { env } from "@/server/env";
import { getStoreSettings } from "@/server/settings";

/** Public, non-sensitive configuration the storefront UI needs (announcement bar, notices). */
export type StorefrontConfig = {
  pixEnabled: boolean;
  pixDiscountBps: number;
  freeShippingThresholdCents: number | null;
  maxInstallments: number | null;
  /** Catalog, prices, photos and shipping fees are illustrative placeholders. */
  demoMode: boolean;
};

export const getStorefrontConfig = cache(async (): Promise<StorefrontConfig> => {
  const s = await getStoreSettings();
  return {
    pixEnabled: s.pixEnabled && s.pixDiscountBps > 0,
    pixDiscountBps: s.pixDiscountBps,
    freeShippingThresholdCents: s.freeShippingThresholdCents,
    maxInstallments: s.maxInstallments,
    demoMode: env().DEMO_MODE,
  };
});
