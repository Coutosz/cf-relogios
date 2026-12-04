import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { formData, redirectTarget, signInAs } from "../../helpers/admin";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { checkoutInput, loadOrder, seedStore, setEnv } from "../../helpers/fixtures";
import { mockRequest } from "../../helpers/next-headers";
import { initialFormState } from "@/components/admin/form-state";
import { deleteSubscriber, updateDataRequestStatus } from "@/server/admin/lgpd-actions";
import { anonymizeOrder } from "@/server/admin/order-actions";
import { createOrderFromCheckout } from "@/server/checkout/place-order";
import { getDb } from "@/server/db/client";
import { adminAuditLog, dataSubjectRequests, newsletterSubscribers, orderItems, orders, type OrderStatus } from "@/server/db/schema";
import { getPublicOrder } from "@/server/orders/public";
import { applyPaymentUpdate } from "@/server/payments/core";
import { fakePayment } from "@/server/payments/fake";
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

async function orderIn(status: OrderStatus) {
  const { variant } = await seedStore({ stock: 5 });
  const placed = await createOrderFromCheckout(checkoutInput(variant.id, { complement: "Apto 12" }));
  if (!placed.ok) throw new Error(placed.error);
  const token = new URL(placed.redirectUrl, "http://x").searchParams.get("t")!;
  await (await getDb()).update(orders).set({ status, trackingCode: "AA123456789BR" }).where(eq(orders.id, placed.orderId));
  return { orderId: placed.orderId, token };
}

const confirm = formData({ confirmAnonymize: "on" });

describe("SEC-12: anonymize a finished order", () => {
  it("is owner only", async () => {
    const { orderId } = await orderIn("delivered");
    expect(await redirectTarget(() => anonymizeOrder(orderId, initialFormState, confirm))).toBe("/admin/login");
    await signInAs("staff");
    expect(await redirectTarget(() => anonymizeOrder(orderId, initialFormState, confirm))).toBe("/admin?erro=permissao");
    expect((await loadOrder(orderId)).anonymizedAt).toBeNull();
  });

  it("replaces personal data, keeps items and totals, kills the order link and audits", async () => {
    const { orderId, token } = await orderIn("delivered");
    const before = await loadOrder(orderId);
    expect(await getPublicOrder(orderId, token)).not.toBeNull();
    await signInAs("owner");

    expect((await anonymizeOrder(orderId, initialFormState, formData({}))).status).toBe("error"); // needs confirmation
    const res = await anonymizeOrder(orderId, initialFormState, confirm);
    expect(res).toMatchObject({ status: "success" });

    const after = await loadOrder(orderId);
    expect(after).toMatchObject({
      customerName: "Cliente anonimizado",
      customerEmail: "anonimizado@anonimizado.invalid",
      customerPhone: "00000000000",
      customerCpf: "00000000000",
      shipCep: "00000000",
      shipStreet: "Anonimizado",
      shipNumber: "0",
      shipComplement: null,
      shipDistrict: "Anonimizado",
      shipCity: before.shipCity,
      shipUf: before.shipUf,
      status: "delivered",
      totalCents: before.totalCents,
      subtotalCents: before.subtotalCents,
    });
    expect(after.anonymizedAt).toBeInstanceOf(Date);
    expect(after.adminNotes).toMatch(/anonimizados \(LGPD\)/);
    const json = JSON.stringify(after);
    for (const value of [before.customerEmail, before.customerCpf, "91234", "Paulista", "Apto 12"]) expect(json).not.toContain(value);

    const db = await getDb();
    expect(await db.select().from(orderItems).where(eq(orderItems.orderId, orderId))).toHaveLength(1);
    expect(await getPublicOrder(orderId, token)).toBeNull();
    expect(await db.select().from(adminAuditLog).where(eq(adminAuditLog.action, "order.anonymize"))).toHaveLength(1);

    expect(await anonymizeOrder(orderId, initialFormState, confirm)).toMatchObject({ status: "error", message: expect.stringMatching(/já foram/) });
  });

  it.each(["delivered", "cancelled", "expired", "refunded"] as const)("works for %s orders", async (status) => {
    const { orderId } = await orderIn(status);
    await signInAs("owner");
    expect((await anonymizeOrder(orderId, initialFormState, confirm)).status).toBe("success");
  });

  it.each(["pending_payment", "paid", "preparing", "shipped"] as const)("refuses %s orders", async (status) => {
    const { orderId } = await orderIn(status);
    await signInAs("owner");
    const res = await anonymizeOrder(orderId, initialFormState, confirm);
    expect(res).toMatchObject({ status: "error", message: expect.stringMatching(/finalizados/) });
    expect((await loadOrder(orderId)).anonymizedAt).toBeNull();
  });

  it("flags a late payment of an anonymized order (no address to ship to)", async () => {
    const { orderId } = await orderIn("expired");
    await signInAs("owner");
    await anonymizeOrder(orderId, initialFormState, confirm);
    await applyPaymentUpdate("fake", fakePayment(await loadOrder(orderId), "approve"));
    const order = await loadOrder(orderId);
    expect(order).toMatchObject({ status: "paid", needsReview: true });
    expect(order.adminNotes).toMatch(/anonimizados: não há endereço/);
  });
});

describe("LGPD requests and subscribers", () => {
  async function request() {
    const [row] = await (await getDb())
      .insert(dataSubjectRequests)
      .values({ type: "deletion", name: "Pessoa", email: "pessoa@example.com", message: "Quero excluir meus dados." })
      .returning();
    return row!;
  }

  it("staff may move a request along but only the owner closes or reopens it", async () => {
    const r = await request();
    await signInAs("staff");
    expect((await updateDataRequestStatus(r.id, initialFormState, formData({ status: "in_progress" }))).status).toBe("success");
    expect(await redirectTarget(() => updateDataRequestStatus(r.id, initialFormState, formData({ status: "done" })))).toBe("/admin?erro=permissao");
    const db = await getDb();
    expect((await db.select().from(dataSubjectRequests))[0]).toMatchObject({ status: "in_progress", resolvedAt: null });

    await db.update(dataSubjectRequests).set({ status: "done" }).where(eq(dataSubjectRequests.id, r.id));
    expect(await redirectTarget(() => updateDataRequestStatus(r.id, initialFormState, formData({ status: "open" })))).toBe("/admin?erro=permissao");
  });

  it("owner marks a request done (audited)", async () => {
    const r = await request();
    await signInAs("owner");
    expect((await updateDataRequestStatus(r.id, initialFormState, formData({ status: "done" }))).status).toBe("success");
    const db = await getDb();
    const [row] = await db.select().from(dataSubjectRequests);
    expect(row!.status).toBe("done");
    expect(row!.resolvedAt).toBeInstanceOf(Date);
    expect(await db.select().from(adminAuditLog).where(eq(adminAuditLog.action, "lgpd_request.done"))).toHaveLength(1);
  });

  it("owner deletes a newsletter subscriber (audited)", async () => {
    const db = await getDb();
    const [sub] = await db.insert(newsletterSubscribers).values({ email: "x@example.com", consentVersion: "v1", unsubscribeToken: "t".repeat(32) }).returning();
    await signInAs("owner");
    expect((await deleteSubscriber(sub!.id, initialFormState, formData({}))).status).toBe("error"); // needs confirmation
    expect((await deleteSubscriber(sub!.id, initialFormState, formData({ confirm: "on" }))).status).toBe("success");
    expect(await db.select().from(newsletterSubscribers)).toHaveLength(0);
    expect(await db.select().from(adminAuditLog).where(eq(adminAuditLog.action, "newsletter.delete"))).toHaveLength(1);
  });
});
