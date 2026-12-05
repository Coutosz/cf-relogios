import { z } from "@/lib/zod";
import type { CouponStatus, PaymentMethod, PricingResult } from "@/lib/pricing";

/** What the browser stores: only identifiers and quantities — never prices. */
export type CartEntry = { variantId: number; quantity: number };

export const MAX_QTY_PER_ITEM = 10;
export const MAX_CART_LINES = 30;

export const cartEntriesSchema = z
  .array(
    z.object({
      variantId: z.number().int().positive(),
      quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM),
    }),
  )
  .max(MAX_CART_LINES);

export const quoteRequestSchema = z.object({
  entries: cartEntriesSchema,
  paymentMethod: z.enum(["pix", "card"]).default("pix"),
  couponCode: z
    .string()
    .trim()
    .max(40)
    .regex(/^[A-Za-z0-9_-]*$/)
    .optional(),
  cep: z
    .string()
    .regex(/^\d{5}-?\d{3}$/)
    .optional(),
});
export type QuoteRequest = z.input<typeof quoteRequestSchema>;

export type QuoteLine = {
  variantId: number;
  productId: number;
  slug: string;
  name: string;
  variantName: string;
  image: { url: string; alt: string; width: number; height: number } | null;
  unitPriceCents: number;
  pixUnitPriceCents: number;
  pixEligible: boolean;
  /** Quantity actually priced (may be lower than requested when stock is short). */
  quantity: number;
  requestedQuantity: number;
  available: number;
  issue: "out_of_stock" | "quantity_reduced" | null;
};

export type CartQuote = {
  lines: QuoteLine[];
  /** Variant ids that no longer exist or are inactive (to be dropped from the cart). */
  removedVariantIds: number[];
  paymentMethod: PaymentMethod;
  pricing: PricingResult;
  pixDiscountBps: number;
  pixEnabled: boolean;
  coupon: { code: string; status: CouponStatus | "invalid" } | null;
  shipping:
    | { status: "not_requested" }
    | { status: "ok"; uf: string; priceCents: number; deliveryEstimate: string | null; free: boolean }
    | { status: "unavailable"; reason: "invalid_cep" | "no_rate" | "lookup_failed" };
};
