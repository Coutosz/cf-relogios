/**
 * Idempotent demo seed:  npm run db:seed
 * Creates categories, the illustrative catalog, default settings and EXAMPLE shipping fees.
 * Optionally creates the first admin when ADMIN_EMAIL and ADMIN_PASSWORD are set.
 */
import "./load-env";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import {
  adminUsers,
  categories,
  productImages,
  products,
  productVariants,
  shippingRates,
  storeSettings,
} from "@/server/db/schema";
import { hashPassword, PASSWORD_MIN_LENGTH } from "@/server/auth/password";
import {
  demoShippingByRegion,
  IMAGE_HEIGHT,
  IMAGE_WIDTH,
  IMAGES_PER_PRODUCT,
  seedCategories,
  seedProducts,
} from "./seed-data";

const IMAGE_ALTS = ["vista frontal", "vista em três quartos", "detalhe do mostrador"];

async function main() {
  // The demo seed overwrites products with the same slug: never run it against a real store
  // (production build, or DEMO_MODE=false — e.g. a laptop pointed at the production DATABASE_URL).
  const realStore = process.env.NODE_ENV === "production" || process.env.DEMO_MODE === "false";
  if (realStore && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("Seed de demonstração bloqueado em produção ou com DEMO_MODE=false (defina ALLOW_DEMO_SEED=true para forçar).");
  }
  const db = await getDb();

  await db.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();

  const categoryIds = new Map<string, number>();
  for (const c of seedCategories) {
    const [row] = await db
      .insert(categories)
      .values({ slug: c.slug, name: c.name, description: c.description, position: c.position })
      .onConflictDoUpdate({
        target: categories.slug,
        set: { name: c.name, description: c.description, position: c.position },
      })
      .returning({ id: categories.id });
    categoryIds.set(c.slug, row!.id);
  }

  for (const p of seedProducts) {
    const values = {
      slug: p.slug,
      name: p.name,
      categoryId: categoryIds.get(p.category) ?? null,
      priceCents: p.priceCents,
      featured: p.featured,
      shortDescription: p.shortDescription,
      description: p.description,
      illustrativeImages: true,
    };
    const [row] = await db
      .insert(products)
      .values(values)
      .onConflictDoUpdate({ target: products.slug, set: values })
      .returning({ id: products.id });
    const productId = row!.id;

    for (const [i, v] of p.variants.entries()) {
      await db
        .insert(productVariants)
        .values({ productId, name: v.name, sku: v.sku, stock: v.stock, position: i })
        .onConflictDoUpdate({ target: productVariants.sku, set: { name: v.name, position: i } });
    }

    await db.delete(productImages).where(eq(productImages.productId, productId));
    await db.insert(productImages).values(
      Array.from({ length: IMAGES_PER_PRODUCT }, (_, i) => ({
        productId,
        url: `/products/${p.slug}/${i + 1}.webp`,
        alt: `Relógio ${p.name} — ${IMAGE_ALTS[i] ?? `imagem ${i + 1}`} (imagem ilustrativa)`,
        width: IMAGE_WIDTH,
        height: IMAGE_HEIGHT,
        position: i,
      })),
    );
  }

  for (const region of Object.values(demoShippingByRegion)) {
    for (const uf of region.ufs) {
      await db
        .insert(shippingRates)
        .values({ uf, priceCents: region.priceCents, deliveryEstimate: null })
        .onConflictDoNothing();
    }
  }

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (email && password) {
    if (password.length < PASSWORD_MIN_LENGTH) {
      throw new Error(`ADMIN_PASSWORD precisa ter ao menos ${PASSWORD_MIN_LENGTH} caracteres.`);
    }
    const existing = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, email));
    if (existing.length === 0) {
      await db.insert(adminUsers).values({
        email,
        name: process.env.ADMIN_NAME?.trim() || "Administrador",
        passwordHash: await hashPassword(password),
        role: "owner",
      });
      console.log(`✓ Administrador criado: ${email}`);
    }
  } else {
    console.log("ℹ Nenhum administrador criado (defina ADMIN_EMAIL e ADMIN_PASSWORD ou use npm run admin:create).");
  }

  console.log(`✓ Seed concluído: ${seedCategories.length} categorias, ${seedProducts.length} produtos ilustrativos.`);
  process.exit(0);
}

main().catch((error) => {
  console.error("✗ Seed falhou:", error instanceof Error ? error.message : error);
  process.exit(1);
});
