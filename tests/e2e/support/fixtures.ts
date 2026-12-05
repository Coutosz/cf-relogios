/**
 * E2E fixtures, inserted into the E2E database right after the demo seed
 * (run by start-server.mjs with `tsx --conditions=react-server`).
 *
 *  - 5 extra products without photos ("Ensaio 1…5", no category, R$ 500 – R$ 990, stock 10):
 *    13 products in total → the catalog has 2 pages of 12; also covers the "Sem foto" card.
 *  - coupons used by the coupon / PIX stacking tests.
 *
 * Keep `tests/e2e/support/data.ts` in sync with this file.
 */
import "../../../scripts/load-env";
import { getDb } from "@/server/db/client";
import { coupons, products, productVariants } from "@/server/db/schema";
import { E2E_COUPONS, E2E_PRODUCTS } from "./data";

async function main() {
  const db = await getDb();
  for (const p of E2E_PRODUCTS) {
    const [row] = await db
      .insert(products)
      .values({
        slug: p.slug,
        name: p.name,
        priceCents: p.priceCents,
        shortDescription: "Produto de teste automatizado (sem foto).",
        description: "Produto criado pelas fixtures de E2E para exercitar a paginação do catálogo.",
        illustrativeImages: false,
      })
      .returning({ id: products.id });
    await db.insert(productVariants).values({ productId: row!.id, name: "Padrão", sku: p.sku, stock: p.stock, position: 0 });
  }
  await db.insert(coupons).values(
    E2E_COUPONS.map((c) => ({ code: c.code, type: c.type, value: c.value, minSubtotalCents: c.minSubtotalCents ?? 0 })),
  );
  console.log(`✓ Fixtures de E2E: ${E2E_PRODUCTS.length} produtos, ${E2E_COUPONS.length} cupons.`);
  process.exit(0);
}

main().catch((error) => {
  console.error("✗ Fixtures de E2E falharam:", error instanceof Error ? error.message : error);
  process.exit(1);
});
