import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { checkoutInput, makeCpf, seedStore, setEnv, variantStock } from "../../helpers/fixtures";
import { createOrderFromCheckout, MAX_PENDING_ORDERS_PER_CUSTOMER } from "@/server/checkout/place-order";
import { getDb } from "@/server/db/client";
import { orders, storeSettings } from "@/server/db/schema";
import { expireStaleOrders } from "@/server/orders/expiration";
import { getStoreSettings } from "@/server/settings";

beforeAll(setupTestDb);
beforeEach(async () => {
  await resetTestDb();
  setEnv({ PAYMENT_PROVIDER: "fake" });
});

const SAME = { email: "repetido@example.com", cpf: makeCpf(424_242) };

describe("SEC-09: pending orders per customer", () => {
  it("allows at most 2 unpaid orders per e-mail and explains why the next one is refused", async () => {
    expect(MAX_PENDING_ORDERS_PER_CUSTOMER).toBe(2);
    const { variant } = await seedStore({ stock: 10 });
    for (let i = 0; i < MAX_PENDING_ORDERS_PER_CUSTOMER; i++) {
      expect((await createOrderFromCheckout(checkoutInput(variant.id, SAME))).ok).toBe(true);
    }
    const third = await createOrderFromCheckout(checkoutInput(variant.id, { email: SAME.email }));
    expect(third.ok).toBe(false);
    if (third.ok) return;
    expect(third.error).toMatch(/Já existe pedido aguardando pagamento com este e-mail ou CPF/);
    expect(third.error).toMatch(/expirar \(em até 30 minutos\)/);
    expect(await variantStock(variant.id)).toBe(8); // the refused order took nothing
  });

  it("counts the CPF too, even with another e-mail (CPF typed with punctuation)", async () => {
    const { variant } = await seedStore({ stock: 10 });
    await createOrderFromCheckout(checkoutInput(variant.id, SAME));
    await createOrderFromCheckout(checkoutInput(variant.id, { cpf: SAME.cpf }));
    const formatted = SAME.cpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, "$1.$2.$3-$4");
    const third = await createOrderFromCheckout(checkoutInput(variant.id, { cpf: formatted }));
    expect(third.ok).toBe(false);
  });

  it("frees the slot once an order is paid, cancelled or expired", async () => {
    const { variant } = await seedStore({ stock: 10 });
    const a = await createOrderFromCheckout(checkoutInput(variant.id, SAME));
    const b = await createOrderFromCheckout(checkoutInput(variant.id, SAME));
    if (!a.ok || !b.ok) throw new Error("pedidos");
    const db = await getDb();
    await db.update(orders).set({ status: "paid" }).where(eq(orders.id, a.orderId));
    expect((await createOrderFromCheckout(checkoutInput(variant.id, SAME))).ok).toBe(true);
    expect((await createOrderFromCheckout(checkoutInput(variant.id, SAME))).ok).toBe(false);

    // Overdue (not yet swept) orders do not count, and expiring them releases their stock.
    await db.update(orders).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(orders.id, b.orderId));
    expect((await createOrderFromCheckout(checkoutInput(variant.id, SAME))).ok).toBe(true);
    await expireStaleOrders();
    expect((await db.select().from(orders).where(eq(orders.id, b.orderId)))[0]!.status).toBe("expired");
  });

  it("holds under concurrent checkouts of the same customer", async () => {
    const { variant } = await seedStore({ stock: 10 });
    const results = await Promise.all(Array.from({ length: 5 }, () => createOrderFromCheckout(checkoutInput(variant.id, SAME))));
    expect(results.filter((r) => r.ok)).toHaveLength(MAX_PENDING_ORDERS_PER_CUSTOMER);
    expect(await variantStock(variant.id)).toBe(10 - MAX_PENDING_ORDERS_PER_CUSTOMER);
  });

  it("expires unpaid orders after 30 minutes by default (still configurable)", async () => {
    expect((await getStoreSettings()).orderExpirationMinutes).toBe(30);
    const db = await getDb();
    await db.update(storeSettings).set({ orderExpirationMinutes: 45 }).where(eq(storeSettings.id, 1));
    const { variant } = await seedStore({ stock: 2 });
    const placed = await createOrderFromCheckout(checkoutInput(variant.id));
    if (!placed.ok) throw new Error(placed.error);
    const [order] = await db.select().from(orders).where(eq(orders.id, placed.orderId));
    const minutes = (order!.expiresAt.getTime() - order!.createdAt.getTime()) / 60_000;
    expect(minutes).toBeGreaterThan(44);
    expect(minutes).toBeLessThan(46);
  });
});
