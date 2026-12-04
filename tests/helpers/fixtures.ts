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
/** A valid CPF (check digits computed) derived from `n`. */
export function makeCpf(n: number): string {
  const base = String(100_000_000 + (n % 800_000_000)).padStart(9, "0");
  const digits = base.split("").map(Number);
  const dv = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += digits[i]! * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  digits.push(dv(9));
  digits.push(dv(10));
  return digits.join("");
}

let customerSeq = 0;

/**
 * Checkout data for a NEW customer on every call (distinct e-mail and CPF), because a customer
 * may hold only MAX_PENDING_ORDERS_PER_CUSTOMER unpaid orders. Pass `email`/`cpf` to reuse one.
 */
export function checkoutInput(variantId: number, overrides: Partial<CheckoutInput> = {}): CheckoutInput {
  customerSeq += 1;
  return {
    entries: [{ variantId, quantity: 1 }],
    paymentMethod: "pix",
    name: "Cliente Teste",
    email: `cliente${customerSeq}@example.com`,
    phone: "(11) 91234-5678",
    cpf: makeCpf(customerSeq * 7919),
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
