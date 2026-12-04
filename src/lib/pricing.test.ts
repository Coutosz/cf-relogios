import { describe, expect, it } from "vitest";
import { calculatePricing, DEFAULT_PRICING_RULES, pixUnitPrice, type PricingInput } from "./pricing";
import { formatBRL } from "./money";

const rules = DEFAULT_PRICING_RULES;

function input(partial: Partial<PricingInput>): PricingInput {
  return {
    lines: [{ unitPriceCents: 50_000, quantity: 1, pixEligible: true }],
    paymentMethod: "pix",
    coupon: null,
    baseShippingCents: 0,
    rules,
    ...partial,
  };
}

describe("PIX discount", () => {
  it("matches the business example: R$ 500,00 → R$ 450,00 no PIX", () => {
    const r = calculatePricing(input({}));
    expect(r.pixDiscountCents).toBe(5_000);
    expect(r.totalCents).toBe(45_000);
    expect(formatBRL(r.totalCents)).toBe("R$ 450,00");
    expect(pixUnitPrice(50_000, rules)).toBe(45_000);
  });

  it("is not applied when paying by card, but exposes the PIX alternative", () => {
    const r = calculatePricing(input({ paymentMethod: "card" }));
    expect(r.pixDiscountCents).toBe(0);
    expect(r.totalCents).toBe(50_000);
    expect(r.pixAlternative).toEqual({ discountCents: 5_000, totalCents: 45_000 });
  });

  it("does not discount shipping by default", () => {
    const r = calculatePricing(input({ baseShippingCents: 3_000 }));
    expect(r.pixDiscountCents).toBe(5_000);
    expect(r.totalCents).toBe(45_000 + 3_000);
  });

  it("can be configured to discount shipping too", () => {
    const r = calculatePricing(input({ baseShippingCents: 3_000, rules: { ...rules, pixAppliesToShipping: true } }));
    expect(r.pixDiscountCents).toBe(5_300);
    expect(r.totalCents).toBe(53_000 - 5_300);
  });

  it("only applies to eligible products", () => {
    const r = calculatePricing(
      input({
        lines: [
          { unitPriceCents: 50_000, quantity: 2, pixEligible: true },
          { unitPriceCents: 30_000, quantity: 1, pixEligible: false },
        ],
      }),
    );
    expect(r.subtotalCents).toBe(130_000);
    expect(r.pixEligibleSubtotalCents).toBe(100_000);
    expect(r.pixDiscountCents).toBe(10_000);
    expect(r.totalCents).toBe(120_000);
  });

  it("is applied once on the order, not per unit", () => {
    const r = calculatePricing(input({ lines: [{ unitPriceCents: 33_333, quantity: 3, pixEligible: true }] }));
    // 99.999 × 10% = 9.999,9 → rounded once to 10.000
    expect(r.pixDiscountCents).toBe(10_000);
    expect(r.totalCents).toBe(89_999);
  });

  it("respects a configurable percentage and can be disabled", () => {
    expect(calculatePricing(input({ rules: { ...rules, pixDiscountBps: 500 } })).totalCents).toBe(47_500);
    expect(calculatePricing(input({ rules: { ...rules, pixEnabled: false } })).totalCents).toBe(50_000);
    expect(calculatePricing(input({ rules: { ...rules, pixEnabled: false } })).pixAlternative).toBeNull();
  });
});

describe("coupons and stacking", () => {
  const coupon15 = { code: "CF15", type: "percent" as const, value: 1_500, minSubtotalCents: 0 };
  const coupon5 = { code: "CF5", type: "percent" as const, value: 500, minSubtotalCents: 0 };

  it("never stacks by default: a larger coupon replaces the PIX discount", () => {
    const r = calculatePricing(input({ coupon: coupon15 }));
    expect(r.couponDiscountCents).toBe(7_500);
    expect(r.pixDiscountCents).toBe(0);
    expect(r.totalCents).toBe(42_500);
    expect(r.couponStatus).toBe("applied");
  });

  it("never stacks by default: PIX wins when it is larger", () => {
    const r = calculatePricing(input({ coupon: coupon5 }));
    expect(r.couponDiscountCents).toBe(0);
    expect(r.pixDiscountCents).toBe(5_000);
    expect(r.couponStatus).toBe("not_combinable_pix_better");
  });

  it("stacks sequentially when enabled (coupon first, PIX on the remainder)", () => {
    const r = calculatePricing(input({ coupon: coupon15, rules: { ...rules, pixStacksWithCoupon: true } }));
    expect(r.couponDiscountCents).toBe(7_500);
    expect(r.pixDiscountCents).toBe(4_250); // 10% of 42.500
    expect(r.totalCents).toBe(38_250);
  });

  it("rejects coupons below the minimum subtotal", () => {
    const r = calculatePricing(input({ paymentMethod: "card", coupon: { ...coupon15, minSubtotalCents: 60_000 } }));
    expect(r.couponDiscountCents).toBe(0);
    expect(r.couponStatus).toBe("below_minimum");
  });

  it("caps fixed coupons at the subtotal and never produces a negative total", () => {
    const r = calculatePricing(
      input({ paymentMethod: "card", coupon: { code: "X", type: "fixed", value: 999_999, minSubtotalCents: 0 } }),
    );
    expect(r.couponDiscountCents).toBe(50_000);
    expect(r.totalCents).toBe(0);
  });
});

describe("shipping and validation", () => {
  it("applies free shipping from the configured threshold", () => {
    const r = calculatePricing(
      input({ baseShippingCents: 4_000, rules: { ...rules, freeShippingThresholdCents: 50_000 } }),
    );
    expect(r.freeShipping).toBe(true);
    expect(r.shippingCents).toBe(0);
  });

  it("keeps shipping null until it is calculated", () => {
    const r = calculatePricing(input({ baseShippingCents: null }));
    expect(r.shippingCents).toBeNull();
    expect(r.totalCents).toBe(45_000);
  });

  it("rejects invalid quantities and prices", () => {
    expect(() => calculatePricing(input({ lines: [{ unitPriceCents: 100, quantity: 0, pixEligible: true }] }))).toThrow();
    expect(() => calculatePricing(input({ lines: [{ unitPriceCents: 10.5, quantity: 1, pixEligible: true }] }))).toThrow();
    expect(() => calculatePricing(input({ lines: [{ unitPriceCents: -1, quantity: 1, pixEligible: true }] }))).toThrow();
  });
});
