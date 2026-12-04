import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { addCoupon, checkoutInput, loadOrder, seedStore, setEnv, variantStock } from "../../helpers/fixtures";
import { eq } from "drizzle-orm";
import { createOrderFromCheckout } from "@/server/checkout/place-order";
import { getDb } from "@/server/db/client";
import { coupons, orderItems, orders, paymentEvents } from "@/server/db/schema";
import { expireStaleOrders } from "@/server/orders/expiration";
import { getPublicOrder } from "@/server/orders/public";
import { applyPaymentUpdate } from "@/server/payments/core";
import { fakePayment } from "@/server/payments/fake";

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  setEnv({ PAYMENT_PROVIDER: "fake", MERCADOPAGO_ACCESS_TOKEN: undefined, MERCADOPAGO_WEBHOOK_SECRET: undefined });
});
afterEach(() => vi.restoreAllMocks());

async function placePixOrder(variantId: number, overrides = {}) {
  const result = await createOrderFromCheckout(checkoutInput(variantId, overrides));
  if (!result.ok) throw new Error(`pedido não criado: ${result.error}`);
  const token = new URL(result.redirectUrl, "http://x").searchParams.get("t")!;
  return { ...result, token };
}

describe("placing an order", () => {
  it("recomputes the total on the server, snapshots items and reserves stock", async () => {
    const { variant } = await seedStore({ stock: 5, priceCents: 50_000 });
    const result = await placePixOrder(variant.id, { entries: [{ variantId: variant.id, quantity: 2 }] });

    expect(result.orderNumber).toMatch(/^CF-\d{6}$/);
    expect(result.redirectUrl).toMatch(new RegExp(`^/pagamento-teste/${result.orderId}\\?t=`));
    expect(await variantStock(variant.id)).toBe(3);

    const order = await loadOrder(result.orderId);
    // 2 × R$ 500 = R$ 1.000; PIX 10% = R$ 100 (products only); shipping SP R$ 25.
    expect(order).toMatchObject({
      status: "pending_payment",
      subtotalCents: 100_000,
      pixDiscountCents: 10_000,
      shippingCents: 2_500,
      totalCents: 92_500,
      paymentProvider: "fake",
      stockReleased: false,
      checkoutUrl: null,
    });
    expect(order.accessTokenHash).not.toContain(result.token);
    // Default expiration is 30 minutes (SEC-09).
    expect(order.expiresAt.getTime()).toBeGreaterThan(Date.now() + 29 * 60_000);
    expect(order.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 30 * 60_000);

    const db = await getDb();
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, result.orderId));
    expect(items).toMatchObject([{ productName: "Relógio Teste", sku: "CF-TESTE-01", unitPriceCents: 50_000, quantity: 2 }]);
  });

  it("refuses when stock is short and keeps stock untouched", async () => {
    const { variant } = await seedStore({ stock: 1 });
    const result = await createOrderFromCheckout(checkoutInput(variant.id, { entries: [{ variantId: variant.id, quantity: 2 }] }));
    expect(result).toMatchObject({ ok: false, cartChanged: true });
    expect(await variantStock(variant.id)).toBe(1);
    expect(await (await getDb()).select().from(orders)).toHaveLength(0);
  });

  it("sells the last unit only once", async () => {
    const { variant } = await seedStore({ stock: 1 });
    const results = await Promise.all([
      createOrderFromCheckout(checkoutInput(variant.id)),
      createOrderFromCheckout(checkoutInput(variant.id)),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(await variantStock(variant.id)).toBe(0);
  });

  it("flags a changed total when the client sends what it saw", async () => {
    const { variant } = await seedStore({ priceCents: 50_000 });
    const result = await createOrderFromCheckout(checkoutInput(variant.id, { expectedTotalCents: 45_000 }));
    expect(result).toMatchObject({ ok: false, cartChanged: true });
    const ok = await createOrderFromCheckout(checkoutInput(variant.id, { expectedTotalCents: 47_500 }));
    expect(ok.ok).toBe(true);
  });

  it("validates fields, the shipping destination and the state", async () => {
    const { variant } = await seedStore();
    const invalid = await createOrderFromCheckout(checkoutInput(variant.id, { cpf: "111.111.111-11", email: "x" }));
    expect(invalid).toMatchObject({ ok: false, fieldErrors: { cpf: "CPF inválido.", email: "Informe um e-mail válido." } });

    const noRate = await createOrderFromCheckout(checkoutInput(variant.id, { cep: "20040-020", uf: "RJ" }));
    expect(noRate).toMatchObject({ ok: false, fieldErrors: { cep: expect.any(String) } });

    const wrongUf = await createOrderFromCheckout(checkoutInput(variant.id, { uf: "MG" }));
    expect(wrongUf).toMatchObject({ ok: false, fieldErrors: { uf: expect.any(String) } });
  });

  it("is unavailable when no payment provider is configured", async () => {
    setEnv({ PAYMENT_PROVIDER: "none" });
    const { variant } = await seedStore();
    const result = await createOrderFromCheckout(checkoutInput(variant.id));
    expect(result.ok).toBe(false);
    expect(await variantStock(variant.id)).toBe(5);
  });

  it("counts coupon uses atomically and respects maxUses", async () => {
    const { variant } = await seedStore({ stock: 5 });
    // 20% coupon beats the 10% PIX discount (they do not stack by default).
    await addCoupon({ code: "VIP20", maxUses: 1 });
    const first = await createOrderFromCheckout(checkoutInput(variant.id, { couponCode: "vip20" }));
    expect(first.ok).toBe(true);
    const order = await loadOrder((first as { orderId: string }).orderId);
    expect(order).toMatchObject({ couponCode: "VIP20", couponDiscountCents: 10_000, pixDiscountCents: 0, totalCents: 42_500 });

    const second = await createOrderFromCheckout(checkoutInput(variant.id, { couponCode: "VIP20" }));
    expect(second).toMatchObject({ ok: false, fieldErrors: { couponCode: expect.any(String) } });
    const [c] = await (await getDb()).select().from(coupons);
    expect(c!.usedCount).toBe(1);
  });

  it("cancels the order and releases stock when the provider cannot create the checkout", async () => {
    setEnv({ PAYMENT_PROVIDER: "mercadopago", MERCADOPAGO_ACCESS_TOKEN: "TEST-x", MERCADOPAGO_WEBHOOK_SECRET: "s" });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { variant } = await seedStore({ stock: 2 });
    const result = await createOrderFromCheckout(checkoutInput(variant.id));
    expect(result.ok).toBe(false);
    expect(await variantStock(variant.id)).toBe(2);
    const [order] = await (await getDb()).select().from(orders);
    expect(order).toMatchObject({ status: "cancelled", stockReleased: true });
  });

  it("stores the Mercado Pago preference and checkout URL", async () => {
    setEnv({ PAYMENT_PROVIDER: "mercadopago", MERCADOPAGO_ACCESS_TOKEN: "TEST-x", MERCADOPAGO_WEBHOOK_SECRET: "s" });
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json({ id: "pref-9", init_point: "https://mp.example/i", sandbox_init_point: "https://mp.example/s" }));
    const { variant } = await seedStore();
    const result = await createOrderFromCheckout(checkoutInput(variant.id));
    expect(result).toMatchObject({ ok: true, redirectUrl: "https://mp.example/s" });
    const body = JSON.parse(String((fetchMock.mock.calls[0]![1] as RequestInit).body));
    expect(body.items[0].unit_price).toBe(475);
    const order = await loadOrder((result as { orderId: string }).orderId);
    expect(order).toMatchObject({ providerReference: "pref-9", checkoutUrl: "https://mp.example/s", paymentProvider: "mercadopago" });
  });
});

describe("payment updates", () => {
  async function pendingOrder(stock = 5) {
    const { variant } = await seedStore({ stock });
    const placed = await placePixOrder(variant.id);
    const order = await loadOrder(placed.orderId);
    return { variant, placed, order };
  }

  it("approves an exact PIX payment once (duplicate notifications are ignored)", async () => {
    const { variant, order } = await pendingOrder();
    const first = await applyPaymentUpdate("fake", fakePayment(order, "approve"));
    expect(first).toMatchObject({ outcome: "applied", status: "paid", flagged: false });
    const again = await applyPaymentUpdate("fake", fakePayment(order, "approve"));
    expect(again).toEqual({ outcome: "duplicate", orderId: order.id });

    const updated = await loadOrder(order.id);
    expect(updated.status).toBe("paid");
    expect(updated.paidAt).not.toBeNull();
    expect(updated.providerPaymentId).toBe(`fake-${order.id}`);
    expect(await variantStock(variant.id)).toBe(4);
    const events = await (await getDb()).select().from(paymentEvents).where(eq(paymentEvents.orderId, order.id));
    expect(events).toHaveLength(1);
  });

  it("never confirms a payment with a different amount", async () => {
    const { order } = await pendingOrder();
    const result = await applyPaymentUpdate("fake", fakePayment(order, "approve_wrong_amount"));
    expect(result).toMatchObject({ outcome: "applied", status: "pending_payment", flagged: true });
    const updated = await loadOrder(order.id);
    expect(updated.needsReview).toBe(true);
    expect(updated.adminNotes).toMatch(/divergência \(valor\)/);
  });

  it("never confirms a PIX order paid with a card", async () => {
    const { order } = await pendingOrder();
    const payment = { ...fakePayment(order, "approve"), paymentMethodId: "visa", paymentTypeId: "credit_card" };
    const result = await applyPaymentUpdate("fake", payment);
    expect(result).toMatchObject({ status: "pending_payment", flagged: true });
    expect((await loadOrder(order.id)).adminNotes).toMatch(/forma de pagamento/);
  });

  it("ignores payments for unknown orders or another provider", async () => {
    const { order } = await pendingOrder();
    expect(await applyPaymentUpdate("fake", { ...fakePayment(order, "approve"), externalReference: "x" })).toEqual({
      outcome: "ignored",
      reason: "unknown_order",
    });
    expect(await applyPaymentUpdate("mercadopago", fakePayment(order, "approve"))).toEqual({
      outcome: "ignored",
      reason: "provider_mismatch",
    });
    expect(await applyPaymentUpdate("fake", { ...fakePayment(order, "approve"), status: "weird" })).toEqual({
      outcome: "ignored",
      reason: "unknown_status",
    });
  });

  it("releases stock exactly once on rejection, duplicates and later expiration", async () => {
    const { variant, order } = await pendingOrder(5);
    expect(await variantStock(variant.id)).toBe(4);

    expect(await applyPaymentUpdate("fake", fakePayment(order, "reject"))).toMatchObject({ status: "cancelled" });
    expect(await variantStock(variant.id)).toBe(5);

    await applyPaymentUpdate("fake", fakePayment(order, "reject")); // duplicate
    await applyPaymentUpdate("fake", { ...fakePayment(order, "reject"), status: "cancelled" }); // other failure status
    await expireStaleOrders(new Date(Date.now() + 24 * 3600_000));
    expect(await variantStock(variant.id)).toBe(5);
    expect(await loadOrder(order.id)).toMatchObject({ status: "cancelled", stockReleased: true });
  });

  it("keeps a pending payment pending", async () => {
    const { order } = await pendingOrder();
    expect(await applyPaymentUpdate("fake", fakePayment(order, "pending"))).toMatchObject({ status: "pending_payment" });
  });

  it("accepts a late payment after expiration and re-reserves the stock", async () => {
    const { variant, order } = await pendingOrder(5);
    expect(await expireStaleOrders(new Date(Date.now() + 2 * 3600_000))).toBe(1);
    expect(await variantStock(variant.id)).toBe(5);

    const result = await applyPaymentUpdate("fake", fakePayment(order, "approve"));
    expect(result).toMatchObject({ status: "paid", flagged: true });
    expect(await variantStock(variant.id)).toBe(4);
    expect(await loadOrder(order.id)).toMatchObject({ status: "paid", stockReleased: false, needsReview: true });
  });

  it("never loses a late payment even without stock (flags it for the admin)", async () => {
    const { variant, order } = await pendingOrder(1);
    await expireStaleOrders(new Date(Date.now() + 2 * 3600_000));
    // Someone else bought the last unit meanwhile.
    await placePixOrder(variant.id);
    expect(await variantStock(variant.id)).toBe(0);

    const result = await applyPaymentUpdate("fake", fakePayment(order, "approve"));
    expect(result).toMatchObject({ status: "paid", flagged: true });
    const updated = await loadOrder(order.id);
    expect(updated).toMatchObject({ status: "paid", needsReview: true, stockReleased: true });
    expect(updated.adminNotes).toMatch(/NÃO há estoque/);
    expect(await variantStock(variant.id)).toBe(0);
  });

  it("marks refunds and returns unshipped items to stock", async () => {
    const { variant, order } = await pendingOrder(5);
    await applyPaymentUpdate("fake", fakePayment(order, "approve"));
    const refund = { ...fakePayment(order, "approve"), status: "refunded" };
    expect(await applyPaymentUpdate("fake", refund)).toMatchObject({ status: "refunded", flagged: true });
    expect(await variantStock(variant.id)).toBe(5);
  });

  it("flags a second approved payment for an already paid order", async () => {
    const { order } = await pendingOrder();
    await applyPaymentUpdate("fake", fakePayment(order, "approve"));
    const second = { ...fakePayment(order, "approve"), id: "fake-outro" };
    expect(await applyPaymentUpdate("fake", second)).toMatchObject({ status: "paid", flagged: true });
  });
});

describe("expiration", () => {
  it("expires only overdue, unflagged pending orders", async () => {
    const { variant } = await seedStore({ stock: 5 });
    const a = await placePixOrder(variant.id);
    const b = await placePixOrder(variant.id);
    const db = await getDb();
    await db.update(orders).set({ needsReview: true }).where(eq(orders.id, b.orderId));
    expect(await expireStaleOrders(new Date())).toBe(0);

    const later = new Date(Date.now() + 2 * 3600_000);
    expect(await expireStaleOrders(later)).toBe(1);
    expect(await expireStaleOrders(later)).toBe(0);
    expect((await loadOrder(a.orderId)).status).toBe("expired");
    expect((await loadOrder(b.orderId)).status).toBe("pending_payment");
    expect(await variantStock(variant.id)).toBe(4);
  });
});

describe("public order page data", () => {
  it("requires the exact token and masks personal data", async () => {
    const { variant } = await seedStore();
    const placed = await placePixOrder(variant.id);

    expect(await getPublicOrder(placed.orderId, "x".repeat(43))).toBeNull();
    expect(await getPublicOrder("00000000-0000-0000-0000-000000000000", placed.token)).toBeNull();
    expect(await getPublicOrder("not-a-uuid", placed.token)).toBeNull();

    const view = await getPublicOrder(placed.orderId, placed.token);
    expect(view).toMatchObject({
      number: placed.orderNumber,
      status: "pending_payment",
      customerFirstName: "Cliente",
      maskedEmail: "cl***@example.com",
      shipping: { city: "São Paulo", uf: "SP", cepMasked: "01310-***" },
      totalCents: 47_500,
      isTestPayment: true,
      items: [{ name: "Relógio Teste", quantity: 1, slug: "relogio-teste" }],
    });
    expect(view!.checkoutUrl).toBe(`/pagamento-teste/${placed.orderId}?t=${placed.token}`);
    const stored = await loadOrder(placed.orderId);
    const json = JSON.stringify(view);
    for (const secret of [stored.customerCpf, stored.customerEmail, "91234", "Paulista"]) expect(json).not.toContain(secret);
  });
});
