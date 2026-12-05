import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { resetTestDb, setupTestDb } from "../../helpers/db";
import { getRelatedProducts } from "@/server/catalog/queries";
import { getDb } from "@/server/db/client";
import { categories, products, productVariants, storeSettings } from "@/server/db/schema";

beforeAll(setupTestDb);
beforeEach(resetTestDb);

async function addProduct(slug: string, categoryId: number | null, stock: number, featured = false) {
  const db = await getDb();
  const [row] = await db.insert(products).values({ slug, name: slug, priceCents: 100_000, categoryId, featured }).returning();
  await db.insert(productVariants).values({ productId: row!.id, name: "Padrão", sku: `SKU-${slug}`, stock });
  return row!;
}

describe("related products (QA D9: a sold-out watch led the list)", () => {
  it("puts in-stock watches first, then featured, inside the same collection", async () => {
    const db = await getDb();
    await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
    const [cat] = await db.insert(categories).values({ slug: "classicos", name: "Clássicos" }).returning();
    const current = await addProduct("atual", cat!.id, 3);
    await addProduct("esgotado-destaque", cat!.id, 0, true);
    await addProduct("com-estoque", cat!.id, 2);
    await addProduct("com-estoque-destaque", cat!.id, 1, true);
    await addProduct("outra-colecao", null, 5);

    const related = await getRelatedProducts({ id: current.id, categoryId: cat!.id });
    expect(related.map((p) => p.slug)).toEqual(["com-estoque-destaque", "com-estoque", "esgotado-destaque", "outra-colecao"]);
  });

  it("fills with other collections, in-stock first, and never repeats the current product", async () => {
    const db = await getDb();
    await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
    const current = await addProduct("atual", null, 3);
    await addProduct("esgotado", null, 0, true);
    await addProduct("disponivel", null, 4);

    const related = await getRelatedProducts({ id: current.id, categoryId: null }, 2);
    expect(related.map((p) => p.slug)).toEqual(["disponivel", "esgotado"]);
  });
});
