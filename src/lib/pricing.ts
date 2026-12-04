/**
 * CF Relógios pricing engine — a pure function shared by the server (authoritative)
 * and the client (display only). The server ALWAYS recomputes totals from database
 * prices before creating an order or a payment; client values are never trusted.
 *
 * Rules (configurable in the admin panel, see `store_settings`):
 *  - PIX discount (default 10%) applies once, on the subtotal of PIX-eligible products.
 *  - Shipping is not discounted unless `pixAppliesToShipping` is enabled.
 *  - PIX discount and coupons do not stack by default: the customer gets the larger one.
 *    When stacking is enabled, the coupon applies first and PIX applies on what remains.
 *  - Free shipping (optional) is based on the product subtotal before discounts.
 */
import { applyBps } from "./money";

export type PaymentMethod = "pix" | "card";

export type PricingRules = {
  pixEnabled: boolean;
  pixDiscountBps: number;
  pixStacksWithCoupon: boolean;
  pixAppliesToShipping: boolean;
  freeShippingThresholdCents: number | null;
};

export type PricingLine = {
  unitPriceCents: number;
  quantity: number;
  pixEligible: boolean;
};

export type PricingCoupon = {
  code: string;
  type: "percent" | "fixed";
  /** Basis points for "percent", cents for "fixed". */
  value: number;
  minSubtotalCents: number;
};

export type PricingInput = {
  lines: PricingLine[];
  paymentMethod: PaymentMethod;
  coupon?: PricingCoupon | null;
  /** Shipping fee before free-shipping rules. Null when not yet calculated. */
  baseShippingCents: number | null;
  rules: PricingRules;
};

export type CouponStatus = "none" | "applied" | "below_minimum" | "not_combinable_pix_better";

export type PricingResult = {
  subtotalCents: number;
  pixEligibleSubtotalCents: number;
  shippingCents: number | null;
  freeShipping: boolean;
  couponDiscountCents: number;
  pixDiscountCents: number;
  totalCents: number;
  couponStatus: CouponStatus;
  /** What the customer saves/pays if they choose PIX (for "pague no PIX" hints). */
  pixAlternative: { discountCents: number; totalCents: number } | null;
};

export const DEFAULT_PRICING_RULES: PricingRules = {
  pixEnabled: true,
  pixDiscountBps: 1000,
  pixStacksWithCoupon: false,
  pixAppliesToShipping: false,
  freeShippingThresholdCents: null,
};

function assertCents(value: number, label: string) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} deve ser um inteiro não negativo (centavos).`);
  }
}

/** Unit price with the PIX discount, for product cards and pages. */
export function pixUnitPrice(priceCents: number, rules: Pick<PricingRules, "pixEnabled" | "pixDiscountBps">) {
  if (!rules.pixEnabled || rules.pixDiscountBps <= 0) return priceCents;
  return priceCents - applyBps(priceCents, rules.pixDiscountBps);
}

function couponAmount(coupon: PricingCoupon, subtotalCents: number): number {
  const raw = coupon.type === "percent" ? applyBps(subtotalCents, coupon.value) : coupon.value;
  return Math.min(raw, subtotalCents);
}

type DiscountOutcome = { coupon: number; pix: number; couponStatus: CouponStatus };

function computeDiscounts(
  input: PricingInput,
  method: PaymentMethod,
  subtotal: number,
  eligible: number,
  shipping: number,
): DiscountOutcome {
  const { rules, coupon } = input;
  const pixActive = method === "pix" && rules.pixEnabled && rules.pixDiscountBps > 0;

  let couponValid = false;
  let couponStatus: CouponStatus = "none";
  if (coupon) {
    couponValid = subtotal >= coupon.minSubtotalCents && subtotal > 0;
    couponStatus = couponValid ? "applied" : "below_minimum";
  }
  const couponOnly = couponValid && coupon ? couponAmount(coupon, subtotal) : 0;

  const pixBase = (eligibleAmount: number) => eligibleAmount + (rules.pixAppliesToShipping ? shipping : 0);
  const pixOnly = pixActive ? applyBps(pixBase(eligible), rules.pixDiscountBps) : 0;

  if (!pixActive) return { coupon: couponOnly, pix: 0, couponStatus };
  if (!couponValid) return { coupon: 0, pix: pixOnly, couponStatus };

  if (rules.pixStacksWithCoupon) {
    // Coupon first; the eligible share of the coupon reduces the PIX base proportionally.
    const eligibleAfterCoupon = subtotal > 0 ? eligible - Math.round((couponOnly * eligible) / subtotal) : 0;
    const pix = applyBps(pixBase(Math.max(0, eligibleAfterCoupon)), rules.pixDiscountBps);
    return { coupon: couponOnly, pix, couponStatus: "applied" };
  }

  // Not combinable: keep the single best discount. Ties favour PIX (the advertised rule).
  if (couponOnly > pixOnly) return { coupon: couponOnly, pix: 0, couponStatus: "applied" };
  return { coupon: 0, pix: pixOnly, couponStatus: "not_combinable_pix_better" };
}

export function calculatePricing(input: PricingInput): PricingResult {
  const { lines, rules } = input;
  assertCents(rules.pixDiscountBps, "pixDiscountBps");
  if (rules.pixDiscountBps > 10_000) throw new RangeError("pixDiscountBps não pode exceder 100%.");

  let subtotal = 0;
  let eligible = 0;
  for (const line of lines) {
    assertCents(line.unitPriceCents, "unitPriceCents");
    if (!Number.isSafeInteger(line.quantity) || line.quantity < 1) {
      throw new RangeError("quantity deve ser um inteiro maior que zero.");
    }
    const lineTotal = line.unitPriceCents * line.quantity;
    subtotal += lineTotal;
    if (line.pixEligible) eligible += lineTotal;
  }

  let shippingCents: number | null = input.baseShippingCents;
  let freeShipping = false;
  if (shippingCents !== null) {
    assertCents(shippingCents, "baseShippingCents");
    if (rules.freeShippingThresholdCents !== null && subtotal > 0 && subtotal >= rules.freeShippingThresholdCents) {
      shippingCents = 0;
      freeShipping = true;
    }
  }
  const shipping = shippingCents ?? 0;

  if (input.coupon) {
    assertCents(input.coupon.value, "coupon.value");
    if (input.coupon.type === "percent" && input.coupon.value > 10_000) {
      throw new RangeError("Cupom percentual não pode exceder 100%.");
    }
  }

  const chosen = computeDiscounts(input, input.paymentMethod, subtotal, eligible, shipping);
  const total = Math.max(0, subtotal - chosen.coupon - chosen.pix + shipping);

  let pixAlternative: PricingResult["pixAlternative"] = null;
  if (rules.pixEnabled && rules.pixDiscountBps > 0) {
    const alt = computeDiscounts(input, "pix", subtotal, eligible, shipping);
    pixAlternative = {
      discountCents: alt.pix,
      totalCents: Math.max(0, subtotal - alt.coupon - alt.pix + shipping),
    };
  }

  return {
    subtotalCents: subtotal,
    pixEligibleSubtotalCents: eligible,
    shippingCents,
    freeShipping,
    couponDiscountCents: chosen.coupon,
    pixDiscountCents: chosen.pix,
    totalCents: total,
    couponStatus: chosen.couponStatus,
    pixAlternative,
  };
}
