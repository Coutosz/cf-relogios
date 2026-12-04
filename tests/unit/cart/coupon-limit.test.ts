import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { addCoupon, seedStore } from "../../helpers/fixtures";
import { mockRequest } from "../../helpers/next-headers";
import { getCartQuote } from "@/server/cart/actions";
import { __resetRateLimits } from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  __resetRateLimits();
  mockRequest.reset("203.0.113.10");
});

describe("SEC-15: invalid coupon attempts per IP", () => {
  it("after 15 invalid codes, ignores coupon codes from that IP but still quotes the cart", async () => {
    const { variant } = await seedStore();
    await addCoupon({ code: "VALE20" });
    const entries = [{ variantId: variant.id, quantity: 1 }];

    for (let i = 0; i < 15; i++) {
      const res = await getCartQuote({ entries, paymentMethod: "card", couponCode: `CHUTE${i}` });
      expect(res.ok && res.data.coupon).toEqual({ code: `CHUTE${i}`, status: "invalid" });
    }

    // The real code no longer works from this IP: answered as invalid, priced without it.
    const blocked = await getCartQuote({ entries, paymentMethod: "card", couponCode: "vale20" });
    expect(blocked.ok).toBe(true);
    if (!blocked.ok) return;
    expect(blocked.data.coupon).toEqual({ code: "VALE20", status: "invalid" });
    expect(blocked.data.pricing.couponDiscountCents).toBe(0);
    expect(blocked.data.lines).toHaveLength(1);

    // Quotes without a coupon are unaffected.
    const plain = await getCartQuote({ entries, paymentMethod: "card" });
    expect(plain.ok).toBe(true);

    // Another IP still can use the code.
    mockRequest.reset("198.51.100.20");
    const other = await getCartQuote({ entries, paymentMethod: "card", couponCode: "VALE20" });
    expect(other.ok && other.data.coupon).toEqual({ code: "VALE20", status: "applied" });
    expect(other.ok && other.data.pricing.couponDiscountCents).toBe(10_000);
  });

  it("does not count valid codes against the limit", async () => {
    const { variant } = await seedStore();
    await addCoupon({ code: "VALE20" });
    const entries = [{ variantId: variant.id, quantity: 1 }];
    for (let i = 0; i < 30; i++) {
      const res = await getCartQuote({ entries, paymentMethod: "card", couponCode: "VALE20" });
      expect(res.ok && res.data.coupon?.status).toBe("applied");
    }
  });
});
