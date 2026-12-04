import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import type { CartQuote, QuoteLine, QuoteRequest } from "@/lib/cart/types";
import { quoteRequestSchema } from "@/lib/cart/types";
import { calculatePricing, pixUnitPrice } from "@/lib/pricing";
import { loadUsableCoupon } from "@/server/coupons";
import { getDb } from "@/server/db/client";
import { products, productVariants } from "@/server/db/schema";
import { getPricingRules } from "@/server/settings";
import { quoteShipping } from "@/server/shipping";

/**
 * Authoritative cart pricing. Reads prices, stock and rules from the database;
 * the client only sends variant ids and quantities. Used both to display the
 * cart and — again, from scratch — right before an order and a payment are created.
 */
export async function quoteCart(raw: QuoteRequest): Promise<CartQuote> {
  const req = quoteRequestSchema.parse(raw);
  const db = await getDb();
  const rules = await getPricingRules();

  // Merge duplicate variant entries.
  const wanted = new Map<number, number>();
  for (const e of req.entries) wanted.set(e.variantId, (wanted.get(e.variantId) ?? 0) + e.quantity);
  const ids = [...wanted.keys()];

  const variants = ids.length
    ? await db.query.productVariants.findMany({
        where: and(inArray(productVariants.id, ids), eq(productVariants.active, true)),
        with: { product: { with: { images: true } } },
      })
    : [];

  const lines: QuoteLine[] = [];
  const found = new Set<number>();
  for (const v of variants) {
    const product = v.product;
    if (!product || !product.active) continue;
    found.add(v.id);
    const requested = Math.min(wanted.get(v.id) ?? 0, 10);
    const quantity = Math.min(requested, v.stock);
    const unit = v.priceCents ?? product.priceCents;
    const cover = [...product.images].sort((a, b) => a.position - b.position)[0];
    lines.push({
      variantId: v.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      variantName: v.name,
      image: cover ? { url: cover.url, alt: cover.alt || product.name, width: cover.width, height: cover.height } : null,
      unitPriceCents: unit,
      pixUnitPriceCents: product.pixEligible ? pixUnitPrice(unit, rules) : unit,
      pixEligible: product.pixEligible,
      quantity,
      requestedQuantity: requested,
      available: v.stock,
      issue: v.stock <= 0 ? "out_of_stock" : quantity < requested ? "quantity_reduced" : null,
    });
  }
  // Keep the order the customer added items in.
  lines.sort((a, b) => ids.indexOf(a.variantId) - ids.indexOf(b.variantId));
  const removedVariantIds = ids.filter((id) => !found.has(id));

  const coupon = await loadUsableCoupon(req.couponCode);

  let shipping: CartQuote["shipping"] = { status: "not_requested" };
  let baseShippingCents: number | null = null;
  if (req.cep) {
    const s = await quoteShipping(req.cep);
    if (s.status === "ok") {
      baseShippingCents = s.priceCents;
      shipping = { status: "ok", uf: s.uf, priceCents: s.priceCents, deliveryEstimate: s.deliveryEstimate, free: false };
    } else {
      shipping = { status: "unavailable", reason: s.reason };
    }
  }

  const priced = lines.filter((l) => l.quantity > 0);
  const pricing = calculatePricing({
    lines: priced.map((l) => ({ unitPriceCents: l.unitPriceCents, quantity: l.quantity, pixEligible: l.pixEligible })),
    paymentMethod: req.paymentMethod,
    coupon,
    baseShippingCents,
    rules,
  });
  if (shipping.status === "ok") shipping = { ...shipping, free: pricing.freeShipping };

  return {
    lines,
    removedVariantIds,
    paymentMethod: req.paymentMethod,
    pricing,
    pixDiscountBps: rules.pixDiscountBps,
    pixEnabled: rules.pixEnabled,
    coupon: req.couponCode
      ? { code: req.couponCode.toUpperCase(), status: coupon ? pricing.couponStatus : "invalid" }
      : null,
    shipping,
  };
}

/** Variant lookup used by "add to cart" to validate ids coming from the client. */
export async function variantExists(variantId: number) {
  const db = await getDb();
  const [row] = await db
    .select({ id: productVariants.id })
    .from(productVariants)
    .innerJoin(products, eq(products.id, productVariants.productId))
    .where(and(eq(productVariants.id, variantId), eq(productVariants.active, true), eq(products.active, true)))
    .limit(1);
  return Boolean(row);
}
