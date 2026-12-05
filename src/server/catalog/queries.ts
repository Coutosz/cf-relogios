import "server-only";
import { and, asc, count, desc, eq, gte, inArray, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { pixUnitPrice } from "@/lib/pricing";
import { getDb } from "@/server/db/client";
import { categories, orderItems, orders, productImages, products, productVariants } from "@/server/db/schema";
import { getPricingRules } from "@/server/settings";
import { foldedColumn, foldedContains } from "./text-search";
import type { CatalogQuery, ProductCard, ProductDetail } from "./types";

export type { CatalogQuery, ProductCard, ProductDetail } from "./types";

type ProductRow = typeof products.$inferSelect & {
  category: typeof categories.$inferSelect | null;
  images: (typeof productImages.$inferSelect)[];
  variants: (typeof productVariants.$inferSelect)[];
};

async function toCard(row: ProductRow): Promise<ProductCard> {
  const rules = await getPricingRules();
  const images = [...row.images].sort((a, b) => a.position - b.position);
  const stock = row.variants.filter((v) => v.active).reduce((sum, v) => sum + v.stock, 0);
  const pick = (i: number) =>
    images[i] ? { url: images[i].url, alt: images[i].alt || row.name, width: images[i].width, height: images[i].height } : null;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    shortDescription: row.shortDescription,
    priceCents: row.priceCents,
    pixPriceCents: row.pixEligible ? pixUnitPrice(row.priceCents, rules) : row.priceCents,
    pixEligible: row.pixEligible && rules.pixEnabled && rules.pixDiscountBps > 0,
    pixDiscountBps: rules.pixDiscountBps,
    category: row.category ? { slug: row.category.slug, name: row.category.name } : null,
    image: pick(0),
    hoverImage: pick(1),
    inStock: stock > 0,
    illustrativeImages: row.illustrativeImages,
    featured: row.featured,
  };
}

const withRelations = {
  category: true,
  images: true,
  variants: true,
} as const;

export const listCategories = cache(async () => {
  const db = await getDb();
  return db
    .select()
    .from(categories)
    .where(eq(categories.active, true))
    .orderBy(asc(categories.position), asc(categories.name));
});

export async function listProducts(query: CatalogQuery) {
  const db = await getDb();
  const pageSize = Math.min(Math.max(query.pageSize ?? 12, 1), 48);
  const page = Math.max(query.page ?? 1, 1);

  const where: SQL[] = [eq(products.active, true)];
  const term = query.q?.trim().slice(0, 80);
  if (term) {
    // Ignores case, accents and hyphens ("ebano" finds "Ébano"); wildcards are matched literally.
    where.push(or(foldedContains(products.name, term), foldedContains(products.shortDescription, term))!);
  }
  if (query.category) {
    const cat = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, query.category));
    if (!cat[0]) return { items: [] as ProductCard[], total: 0, page, pageCount: 0, pageSize };
    where.push(eq(products.categoryId, cat[0].id));
  }
  if (query.minPriceCents !== undefined) where.push(gte(products.priceCents, query.minPriceCents));
  if (query.maxPriceCents !== undefined) where.push(lte(products.priceCents, query.maxPriceCents));
  if (query.inStockOnly) {
    where.push(
      sql`exists (select 1 from ${productVariants} v where v.product_id = ${products.id} and v.active and v.stock > 0)`,
    );
  }

  const orderBy = (() => {
    switch (query.sort) {
      case "price_asc":
        return [asc(products.priceCents), asc(products.id)];
      case "price_desc":
        return [desc(products.priceCents), asc(products.id)];
      case "newest":
        return [desc(products.createdAt), desc(products.id)];
      case "name":
        // Portuguese-friendly A–Z on any collation ("Âmbar" before "Basalto", not after "Z").
        return [asc(foldedColumn(products.name)), asc(products.id)];
      default:
        return [desc(products.featured), desc(products.createdAt), asc(products.id)];
    }
  })();

  const filter = and(...where);
  const [{ total }] = await db.select({ total: count() }).from(products).where(filter);
  const rows = await db.query.products.findMany({
    where: filter,
    orderBy,
    limit: pageSize,
    offset: (page - 1) * pageSize,
    with: withRelations,
  });

  const items = await Promise.all(rows.map((r) => toCard(r as ProductRow)));
  return { items, total, page, pageCount: Math.ceil(total / pageSize), pageSize };
}

export const getProductBySlug = cache(async (slug: string): Promise<ProductDetail | null> => {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const db = await getDb();
  const row = await db.query.products.findFirst({
    where: and(eq(products.slug, slug), eq(products.active, true)),
    with: withRelations,
  });
  if (!row) return null;
  const rules = await getPricingRules();
  const card = await toCard(row as ProductRow);
  const specs: { label: string; value: string }[] = [];
  const push = (label: string, value: string | number | null | undefined, suffix = "") => {
    if (value !== null && value !== undefined && value !== "") specs.push({ label, value: `${value}${suffix}` });
  };
  push("Mecanismo", row.movement);
  push("Material da caixa", row.caseMaterial);
  push("Diâmetro da caixa", row.caseDiameterMm, " mm");
  push("Espessura da caixa", row.caseThicknessMm, " mm");
  push("Pulseira", row.strapMaterial);
  push("Vidro", row.crystal);
  push("Resistência à água", row.waterResistance);
  push("Peso", row.weightGrams, " g");
  push("Garantia", row.warranty);
  for (const s of row.extraSpecs ?? []) push(s.label, s.value);

  return {
    ...card,
    description: row.description,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    categoryId: row.categoryId,
    images: [...row.images]
      .sort((a, b) => a.position - b.position)
      .map((i) => ({ url: i.url, alt: i.alt || row.name, width: i.width, height: i.height })),
    variants: [...row.variants]
      .filter((v) => v.active)
      .sort((a, b) => a.position - b.position)
      .map((v) => {
        const price = v.priceCents ?? row.priceCents;
        return {
          id: v.id,
          name: v.name,
          sku: v.sku,
          priceCents: price,
          pixPriceCents: row.pixEligible ? pixUnitPrice(price, rules) : price,
          stock: v.stock,
        };
      }),
    specs,
  };
});

export async function getFeaturedProducts(limit = 8) {
  const db = await getDb();
  const rows = await db.query.products.findMany({
    where: and(eq(products.active, true), eq(products.featured, true)),
    orderBy: [desc(products.createdAt)],
    limit,
    with: withRelations,
  });
  return Promise.all(rows.map((r) => toCard(r as ProductRow)));
}

/**
 * "Veja também": same collection first, then other products. Within each group, watches in
 * stock come first, then featured, then newest (QA D9: a sold-out watch led the list).
 */
export async function getRelatedProducts(product: Pick<ProductDetail, "id" | "categoryId">, limit = 4) {
  const db = await getDb();
  const order = [desc(products.featured), desc(products.createdAt), desc(products.id)];
  const pool = Math.max(limit * 6, 24);
  // Array.prototype.sort is stable, so featured/newest order is kept inside each stock group.
  const ranked = async (rows: unknown[]) =>
    (await Promise.all(rows.map((r) => toCard(r as ProductRow)))).sort((a, b) => Number(b.inStock) - Number(a.inStock));

  const sameCategory = product.categoryId
    ? await db.query.products.findMany({
        where: and(eq(products.active, true), eq(products.categoryId, product.categoryId), ne(products.id, product.id)),
        orderBy: order,
        limit: pool,
        with: withRelations,
      })
    : [];
  let cards = (await ranked(sameCategory)).slice(0, limit);
  if (cards.length < limit) {
    const exclude = [product.id, ...cards.map((c) => c.id)];
    const others = await db.query.products.findMany({
      where: and(eq(products.active, true), sql`${products.id} not in ${exclude}`),
      orderBy: order,
      limit: pool,
      with: withRelations,
    });
    cards = [...cards, ...(await ranked(others)).slice(0, limit - cards.length)];
  }
  return cards;
}

/**
 * "Mais vendidos" — only from real paid orders. Returns [] until a product has
 * at least `bestsellerMinUnits` paid units, so the section stays hidden otherwise.
 */
export async function getBestsellers(minUnits: number, limit = 4) {
  const db = await getDb();
  const paidStatuses = ["paid", "preparing", "shipped", "delivered"] as const;
  const ranking = await db
    .select({ productId: orderItems.productId, units: sql<number>`sum(${orderItems.quantity})::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orderItems.orderId, orders.id))
    .where(inArray(orders.status, [...paidStatuses]))
    .groupBy(orderItems.productId)
    .having(sql`sum(${orderItems.quantity}) >= ${minUnits}`)
    .orderBy(desc(sql`sum(${orderItems.quantity})`))
    .limit(limit);

  const ids = ranking.map((r) => r.productId).filter((id): id is number => id !== null);
  if (ids.length === 0) return [];
  const rows = await db.query.products.findMany({
    where: and(eq(products.active, true), inArray(products.id, ids)),
    with: withRelations,
  });
  const cards = await Promise.all(rows.map((r) => toCard(r as ProductRow)));
  return ids.map((id) => cards.find((c) => c.id === id)).filter((c): c is ProductCard => Boolean(c));
}
