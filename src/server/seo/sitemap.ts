import "server-only";
import type { MetadataRoute } from "next";
import { asc, eq } from "drizzle-orm";
import { LEGAL_SLUGS, legalDocs } from "@/content/legal";
import { getDb } from "@/server/db/client";
import { categories, products } from "@/server/db/schema";
import { env } from "@/server/env";

/**
 * Public store routes used by the sitemap. Must match the pages in src/app/(store):
 *   /                      home
 *   /relogios              catalog
 *   /relogios/{slug}       product page
 *   /colecoes              collections index
 *   /colecoes/{slug}       category page
 *   /seus-dados            LGPD requests
 *   /{legal slug}          legal pages (politica-de-privacidade, entrega, …)
 * Cart, checkout, order and payment pages are private and stay out (see robots.ts).
 */
export const PRIVATE_PATHS = ["/admin", "/checkout", "/carrinho", "/pedido", "/api", "/pagamento-teste"] as const;

export function siteUrl(): string {
  return env().SITE_URL.replace(/\/+$/, "");
}

export async function buildSitemap(now = new Date()): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${base}/relogios`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/colecoes`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    ...LEGAL_SLUGS.map((slug) => ({
      url: `${base}/${slug}`,
      lastModified: new Date(`${legalDocs[slug].updatedAt}T12:00:00-03:00`),
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
    { url: `${base}/seus-dados`, changeFrequency: "yearly", priority: 0.2 },
  ];

  try {
    const db = await getDb();
    const [cats, prods] = await Promise.all([
      db
        .select({ slug: categories.slug, updatedAt: categories.updatedAt })
        .from(categories)
        .where(eq(categories.active, true))
        .orderBy(asc(categories.position)),
      db
        .select({ slug: products.slug, updatedAt: products.updatedAt })
        .from(products)
        .where(eq(products.active, true))
        .orderBy(asc(products.id)),
    ]);
    for (const c of cats) {
      entries.push({ url: `${base}/colecoes/${encodeURIComponent(c.slug)}`, lastModified: c.updatedAt, changeFrequency: "weekly", priority: 0.7 });
    }
    for (const p of prods) {
      entries.push({ url: `${base}/relogios/${encodeURIComponent(p.slug)}`, lastModified: p.updatedAt, changeFrequency: "weekly", priority: 0.8 });
    }
  } catch (error) {
    // The static part is still useful if the database is unavailable.
    console.error("[sitemap] catálogo indisponível:", error instanceof Error ? error.message : "erro desconhecido");
  }
  return entries;
}

export function buildRobots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: [...PRIVATE_PATHS] }],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
