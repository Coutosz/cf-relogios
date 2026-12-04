/** Small, explicit data builders for integration tests (illustrative values only). */
import { eq } from "drizzle-orm";
import type { CheckoutInput } from "@/lib/checkout/schema";
import { getDb } from "@/server/db/client";
import { coupons, orders, products, productVariants, shippingRates, storeSettings } from "@/server/db/schema";
import { __resetEnvCache } from "@/server/env";

export async function seedStore(opts: { stock?: number; priceCents?: number; pixEligible?: boolean } = {}) {
  const db = await getDb();
  await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
  await db.insert(shippingRates).values({ uf: "SP", priceCents: 2_500, deliveryEstimate: null });
  const [product] = await db
    .insert(products)
    .values({ slug: "relogio-teste", name: "Relógio Teste", priceCents: opts.priceCents ?? 50_000, pixEligible: opts.pixEligible ?? true })
    .returning();
  const [variant] = await db
    .insert(productVariants)
    .values({ productId: product!.id, name: "Padrão", sku: "CF-TESTE-01", stock: opts.stock ?? 5 })
    .returning();
  return { product: product!, variant: variant! };
}

export async function addCoupon(values: Partial<typeof coupons.$inferInsert> & { code: string }) {
  const db = await getDb();
  const [row] = await db
    .insert(coupons)
    .values({ type: "percent", value: 2_000, ...values })
    .returning();
  return row!;
}

export async function variantStock(variantId: number) {
  const db = await getDb();
  const [row] = await db.select({ stock: productVariants.stock }).from(productVariants).where(eq(productVariants.id, variantId));
  return row!.stock;
}

export async function loadOrder(orderId: string) {
  const db = await getDb();
  const [row] = await db.select().from(orders).where(eq(orders.id, orderId));
  return row!;
}

/** A valid checkout for CEP 01310-100 (São Paulo). The CPF is a syntactically valid test number. */
export function checkoutInput(variantId: number, overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  return {
    entries: [{ variantId, quantity: 1 }],
    paymentMethod: "pix",
    name: "Cliente Teste",
    email: "cliente@example.com",
    phone: "(11) 91234-5678",
    cpf: "529.982.247-25",
    cep: "01310-100",
    street: "Avenida Paulista",
    number: "1000",
    complement: "",
    district: "Bela Vista",
    city: "São Paulo",
    uf: "SP",
    acceptTerms: true,
    ...overrides,
  };
}

/** Sets environment variables for the current test and makes `env()` re-read them. */
export function setEnv(values: Record<string, string | undefined>) {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  __resetEnvCache();
}
