import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { createAdmin, formData, redirectTarget, signInAs, TEST_PASSWORD } from "../../helpers/admin";
import { checkoutInput, loadOrder, seedStore, setEnv, variantStock } from "../../helpers/fixtures";
import { mockRequest } from "../../helpers/next-headers";
import { eq } from "drizzle-orm";
import { initialFormState } from "@/components/admin/form-state";
import * as authActions from "@/server/admin/auth-actions";
import * as categoryActions from "@/server/admin/category-actions";
import * as couponActions from "@/server/admin/coupon-actions";
import { getDashboard } from "@/server/admin/dashboard";
import * as lgpdActions from "@/server/admin/lgpd-actions";
import * as orderActions from "@/server/admin/order-actions";
import * as productActions from "@/server/admin/product-actions";
import * as settingsActions from "@/server/admin/settings-actions";
import * as shippingActions from "@/server/admin/shipping-actions";
import { ADMIN_COOKIE } from "@/server/auth/session";
import { createOrderFromCheckout } from "@/server/checkout/place-order";
import { getDb } from "@/server/db/client";
import { adminAuditLog, adminSessions, coupons, products, storeSettings } from "@/server/db/schema";
import { applyPaymentUpdate } from "@/server/payments/core";
import { fakePayment } from "@/server/payments/fake";
import { canTransition } from "@/server/orders/transitions";
import { __resetRateLimits } from "@/server/security/rate-limit";

vi.mock("next/headers", () => import("../../helpers/next-headers"));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }));

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  __resetRateLimits();
  mockRequest.reset();
  setEnv({ PAYMENT_PROVIDER: "fake" });
});

const ORDER_ID = "8f6c2a1e-1b2c-4d3e-9f00-123456789abc";

/** Every mutating admin server action, called with plausible arguments. */
const ALL_ACTIONS: [string, () => Promise<unknown>][] = [
  ["createProduct", () => productActions.createProduct(initialFormState, formData({}))],
  ["updateProduct", () => productActions.updateProduct(1, initialFormState, formData({}))],
  ["deleteProduct", () => productActions.deleteProduct(1, initialFormState, formData({ confirm: "on" }))],
  ["createVariant", () => productActions.createVariant(1, initialFormState, formData({}))],
  ["updateVariant", () => productActions.updateVariant(1, initialFormState, formData({}))],
  ["updateProductImage", () => productActions.updateProductImage(1, initialFormState, formData({}))],
  ["createCategory", () => categoryActions.createCategory(initialFormState, formData({}))],
  ["updateCategory", () => categoryActions.updateCategory(1, initialFormState, formData({}))],
  ["deleteCategory", () => categoryActions.deleteCategory(1, initialFormState, formData({ confirm: "on" }))],
  ["createCoupon", () => couponActions.createCoupon(initialFormState, formData({}))],
  ["updateCoupon", () => couponActions.updateCoupon(1, initialFormState, formData({}))],
  ["deleteCoupon", () => couponActions.deleteCoupon(1, initialFormState, formData({ confirm: "on" }))],
  ["changeOrderStatus", () => orderActions.changeOrderStatus(ORDER_ID, initialFormState, formData({ to: "cancelled" }))],
  ["confirmReviewedPayment", () => orderActions.confirmReviewedPayment(ORDER_ID, initialFormState, formData({}))],
  ["updateOrderDetails", () => orderActions.updateOrderDetails(ORDER_ID, initialFormState, formData({}))],
  ["anonymizeOrder", () => orderActions.anonymizeOrder(ORDER_ID, initialFormState, formData({ confirmAnonymize: "on" }))],
  ["saveShippingRates", () => shippingActions.saveShippingRates(initialFormState, formData({}))],
  ["saveSettings", () => settingsActions.saveSettings(initialFormState, formData({}))],
  ["updateDataRequestStatus", () => lgpdActions.updateDataRequestStatus(1, initialFormState, formData({ status: "done" }))],
  ["deleteSubscriber", () => lgpdActions.deleteSubscriber(1, initialFormState, formData({ confirm: "on" }))],
];

const OWNER_ONLY = ["deleteProduct", "deleteCategory", "deleteCoupon", "confirmReviewedPayment", "anonymizeOrder", "saveSettings", "deleteSubscriber"];

describe("admin authorization", () => {
  it.each(ALL_ACTIONS)("%s redirects to the login page when signed out", async (_name, run) => {
    expect(await redirectTarget(run)).toBe("/admin/login");
  });

  it.each(ALL_ACTIONS.filter(([name]) => OWNER_ONLY.includes(name)))("%s is reserved to the owner", async (_name, run) => {
    await signInAs("staff");
    expect(await redirectTarget(run)).toBe("/admin?erro=permissao");
  });

  it("rejects a forged or expired session cookie", async () => {
    mockRequest.cookies.set(ADMIN_COOKIE, "token-inventado-que-nao-existe-no-banco");
    expect(await redirectTarget(ALL_ACTIONS[0]![1])).toBe("/admin/login");
    const user = await signInAs("owner");
    await (await getDb()).update(adminSessions).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(adminSessions.userId, user.id));
    expect(await redirectTarget(ALL_ACTIONS[0]![1])).toBe("/admin/login");
  });
});

describe("admin login", () => {
  const login = (email: string, password: string) => authActions.loginAction(initialFormState, formData({ email, password }));

  it("signs in with the right password and audits it", async () => {
    await createAdmin("owner", "dona@example.com");
    expect(await redirectTarget(() => login("Dona@Example.com", TEST_PASSWORD))).toBe("/admin");
    expect(mockRequest.cookies.get(ADMIN_COOKIE)).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const db = await getDb();
    const [session] = await db.select().from(adminSessions);
    expect(session!.id).not.toBe(mockRequest.cookies.get(ADMIN_COOKIE)); // only the hash is stored
    expect(await db.select().from(adminAuditLog)).toMatchObject([{ action: "login" }]);
  });

  it("answers the same generic error for unknown e-mail and wrong password", async () => {
    await createAdmin("owner", "dona@example.com");
    const unknown = await login("ninguem@example.com", TEST_PASSWORD);
    const wrong = await login("dona@example.com", "senha-errada-123");
    expect(unknown).toEqual(wrong);
    expect(unknown).toMatchObject({ status: "error", message: "E-mail ou senha inválidos." });
    expect(mockRequest.cookies.has(ADMIN_COOKIE)).toBe(false);
  });

  it("rate limits attempts per e-mail, even from different IPs", async () => {
    await createAdmin("owner", "dona@example.com");
    for (let i = 0; i < 5; i++) {
      mockRequest.reset(`198.51.100.${i + 1}`);
      await login("dona@example.com", "errada-000000");
    }
    mockRequest.reset("198.51.100.99");
    const blocked = await login("dona@example.com", TEST_PASSWORD);
    expect(blocked.message).toMatch(/Muitas tentativas/);
  });

  it("does not count successful sign-ins against the limit (QA D11)", async () => {
    await createAdmin("owner", "dona@example.com");
    for (let i = 0; i < 8; i++) {
      mockRequest.reset();
      expect(await redirectTarget(() => login("dona@example.com", TEST_PASSWORD))).toBe("/admin");
    }
    for (let i = 0; i < 5; i++) await login("dona@example.com", "errada-000000");
    expect((await login("dona@example.com", TEST_PASSWORD)).message).toMatch(/Muitas tentativas/);
  });

  it("logs out and deletes the session", async () => {
    await signInAs("owner");
    expect(await redirectTarget(() => authActions.logoutAction())).toBe("/admin/login");
    expect(mockRequest.cookies.has(ADMIN_COOKIE)).toBe(false);
    expect(await (await getDb()).select().from(adminSessions)).toHaveLength(0);
  });
});

describe("catalog management", () => {
  const productForm = (over: Record<string, string> = {}) =>
    formData({ name: "Relógio Novo", slug: "relogio-novo", categoryId: "", price: "1.290,50", shortDescription: "", description: "", sku: "cf-novo-01", stock: "3", active: "on", pixEligible: "on", ...over });

  it("creates a product with its default variant and audits it", async () => {
    await signInAs("staff");
    const target = await redirectTarget(() => productActions.createProduct(initialFormState, productForm()));
    expect(target).toMatch(/^\/admin\/produtos\/\d+\?ok=criado$/);
    const db = await getDb();
    const [p] = await db.select().from(products);
    expect(p).toMatchObject({ name: "Relógio Novo", priceCents: 129_050, active: true, pixEligible: true, featured: false, caseDiameterMm: null });
    expect(await db.select().from(adminAuditLog).where(eq(adminAuditLog.action, "product.create"))).toHaveLength(1);
  });

  it("validates fields with readable messages", async () => {
    await signInAs("owner");
    const res = await productActions.createProduct(initialFormState, productForm({ slug: "Com Espaço", price: "abc", caseDiameterMm: "9999" }));
    expect(res.status).toBe("error");
    expect(Object.keys(res.fieldErrors ?? {})).toEqual(expect.arrayContaining(["slug", "price", "caseDiameterMm"]));
  });

  it("refuses to delete a product that was sold, and deletes an unsold one", async () => {
    const { product, variant } = await seedStore();
    await createOrderFromCheckout(checkoutInput(variant.id));
    await signInAs("owner");
    const res = await productActions.deleteProduct(product.id, initialFormState, formData({ confirm: "on" }));
    expect(res).toMatchObject({ status: "error", message: expect.stringMatching(/Desative-o/) });

    const db = await getDb();
    const [other] = await db.insert(products).values({ slug: "sem-vendas", name: "Sem vendas", priceCents: 1000 }).returning();
    expect(await redirectTarget(() => productActions.deleteProduct(other!.id, initialFormState, formData({ confirm: "on" })))).toBe(
      "/admin/produtos?ok=excluido",
    );
  });

  it("stores coupon values in basis points / cents and São Paulo dates", async () => {
    await signInAs("staff");
    const target = await redirectTarget(() =>
      couponActions.createCoupon(
        initialFormState,
        formData({ code: "natal12", type: "percent", value: "12,5", minSubtotal: "300,00", maxUses: "50", startsAt: "2026-12-01T00:00", endsAt: "2026-12-26T23:59", active: "on" }),
      ),
    );
    expect(target).toMatch(/^\/admin\/cupons\/\d+\?ok=criado$/);
    const [c] = await (await getDb()).select().from(coupons);
    expect(c).toMatchObject({ code: "NATAL12", value: 1250, minSubtotalCents: 30_000, maxUses: 50 });
    expect(c!.startsAt!.toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });

  it("saves settings (owner) with percent → basis points", async () => {
    await signInAs("owner");
    const res = await settingsActions.saveSettings(
      initialFormState,
      formData({ pixEnabled: "on", pixDiscount: "12,5", freeShippingThreshold: "", bestsellerMinUnits: "3", orderExpirationMinutes: "90", maxInstallments: "6" }),
    );
    expect(res.status).toBe("success");
    const [s] = await (await getDb()).select().from(storeSettings);
    expect(s).toMatchObject({ pixEnabled: true, pixDiscountBps: 1250, pixStacksWithCoupon: false, freeShippingThresholdCents: null, orderExpirationMinutes: 90, maxInstallments: 6 });
  });
});

describe("order management", () => {
  it("only allows the documented transitions", () => {
    expect(canTransition("pending_payment", "cancelled")).toBe(true);
    expect(canTransition("pending_payment", "paid")).toBe(false);
    expect(canTransition("paid", "preparing")).toBe(true);
    expect(canTransition("preparing", "shipped")).toBe(true);
    expect(canTransition("shipped", "delivered")).toBe(true);
    expect(canTransition("paid", "refunded")).toBe(true);
    expect(canTransition("shipped", "refunded")).toBe(false);
    expect(canTransition("delivered", "cancelled")).toBe(false);
    expect(canTransition("expired", "paid")).toBe(false);
  });

  it("cancels an unpaid order once and gives the stock back", async () => {
    const { variant } = await seedStore({ stock: 3 });
    const placed = await createOrderFromCheckout(checkoutInput(variant.id));
    if (!placed.ok) throw new Error(placed.error);
    await signInAs("owner");
    const noConfirm = await orderActions.changeOrderStatus(placed.orderId, initialFormState, formData({ to: "cancelled" }));
    expect(noConfirm.status).toBe("error");
    const res = await orderActions.changeOrderStatus(placed.orderId, initialFormState, formData({ to: "cancelled", confirmCancel: "on" }));
    expect(res.status).toBe("success");
    expect(await variantStock(variant.id)).toBe(3);
    const again = await orderActions.changeOrderStatus(placed.orderId, initialFormState, formData({ to: "cancelled", confirmCancel: "on" }));
    expect(again.status).toBe("error");
    expect(await variantStock(variant.id)).toBe(3);
  });

  it("rejects transitions that skip steps", async () => {
    const { variant } = await seedStore();
    const placed = await createOrderFromCheckout(checkoutInput(variant.id));
    if (!placed.ok) throw new Error(placed.error);
    await signInAs("owner");
    const res = await orderActions.changeOrderStatus(placed.orderId, initialFormState, formData({ to: "shipped" }));
    expect(res.status).toBe("error");
    expect((await loadOrder(placed.orderId)).status).toBe("pending_payment");
  });
});

describe("dashboard", () => {
  it("counts only paid orders", async () => {
    const { variant } = await seedStore({ stock: 5 });
    const a = await createOrderFromCheckout(checkoutInput(variant.id));
    const b = await createOrderFromCheckout(checkoutInput(variant.id, { entries: [{ variantId: variant.id, quantity: 2 }] }));
    await createOrderFromCheckout(checkoutInput(variant.id)); // stays pending
    if (!a.ok || !b.ok) throw new Error("pedidos");
    await applyPaymentUpdate("fake", fakePayment(await loadOrder(a.orderId), "approve"));
    await applyPaymentUpdate("fake", fakePayment(await loadOrder(b.orderId), "approve"));

    const d = await getDashboard();
    expect(d.orderCount).toBe(2);
    expect(d.revenueCents).toBe(47_500 + 92_500);
    expect(d.averageTicketCents).toBe(70_000);
    expect(d.topProducts).toEqual([{ name: "Relógio Teste", units: 3, revenueCents: 150_000 }]);
    expect(d.pendingPayment).toBe(1);
    expect(d.toShip).toBe(2);
  });
});
