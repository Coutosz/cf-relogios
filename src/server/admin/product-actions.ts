"use server";

import { and, asc, count, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { audit, requireAdmin, requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { categories, orderItems, productImages, products, productVariants, type ProductSpec } from "@/server/db/schema";
import { deleteMediaFile, processProductImage, saveProductImage, UploadError } from "@/server/media/storage";
import {
  checkbox,
  fail,
  field,
  fromZod,
  isUniqueViolation,
  ok,
  zInt,
  zMoney,
  zOptionalInt,
  zOptionalMoney,
  zOptionalText,
  zSlug,
} from "./forms";

const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

/** Catalog pages read the database at request time or are revalidated here. */
function revalidateCatalog() {
  revalidatePath("/", "layout");
}

function parseExtraSpecs(raw: string): { specs: ProductSpec[] } | { error: string } {
  const specs: ProductSpec[] = [];
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > 15) return { error: "Máximo de 15 linhas." };
  for (const line of lines) {
    const i = line.indexOf(":");
    const label = i > 0 ? line.slice(0, i).trim() : "";
    const value = i > 0 ? line.slice(i + 1).trim() : "";
    if (!label || !value || label.length > 40 || value.length > 120) {
      return { error: `Linha inválida: “${line.slice(0, 40)}”. Use “Rótulo: valor”.` };
    }
    specs.push({ label, value });
  }
  return { specs };
}

const productSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(120, "Máximo de 120 caracteres."),
  slug: zSlug,
  categoryId: z
    .string()
    .trim()
    .transform((v) => (v ? Number(v) : null))
    .pipe(z.number({ message: "Categoria inválida." }).int("Categoria inválida.").positive("Categoria inválida.").nullable()),
  price: zMoney("Preço").pipe(z.number().int().positive("O preço deve ser maior que zero.").max(100_000_000)),
  shortDescription: z.string().trim().max(300, "Máximo de 300 caracteres."),
  description: z.string().trim().max(5000, "Máximo de 5.000 caracteres."),
  caseMaterial: zOptionalText(120),
  caseDiameterMm: zOptionalInt("Diâmetro", 1, 200),
  caseThicknessMm: zOptionalInt("Espessura", 1, 100),
  strapMaterial: zOptionalText(120),
  movement: zOptionalText(120),
  waterResistance: zOptionalText(120),
  crystal: zOptionalText(120),
  weightGrams: zOptionalInt("Peso", 1, 5000),
  warranty: zOptionalText(200),
  seoTitle: zOptionalText(120),
  seoDescription: zOptionalText(300),
});

const TEXT_FIELDS = [
  "name",
  "slug",
  "categoryId",
  "price",
  "shortDescription",
  "description",
  "caseMaterial",
  "caseDiameterMm",
  "caseThicknessMm",
  "strapMaterial",
  "movement",
  "waterResistance",
  "crystal",
  "weightGrams",
  "warranty",
  "seoTitle",
  "seoDescription",
] as const;

type ProductValues = Omit<z.infer<typeof productSchema>, "price"> & {
  priceCents: number;
  extraSpecs: ProductSpec[];
  pixEligible: boolean;
  featured: boolean;
  active: boolean;
};

async function parseProduct(fd: FormData): Promise<{ error: AdminFormState } | { values: ProductValues }> {
  const raw = Object.fromEntries(TEXT_FIELDS.map((k) => [k, field(fd, k)]));
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return { error: fromZod(parsed.error) };
  const extra = parseExtraSpecs(field(fd, "extraSpecs"));
  if ("error" in extra) return { error: fail("Revise os campos destacados.", { extraSpecs: extra.error }) };
  if (parsed.data.categoryId !== null) {
    const db = await getDb();
    const [cat] = await db.select({ id: categories.id }).from(categories).where(eq(categories.id, parsed.data.categoryId));
    if (!cat) return { error: fail("Revise os campos destacados.", { categoryId: "Categoria inexistente." }) };
  }
  const { price, ...rest } = parsed.data;
  return {
    values: {
      ...rest,
      priceCents: price,
      extraSpecs: extra.specs,
      pixEligible: checkbox(fd, "pixEligible"),
      featured: checkbox(fd, "featured"),
      active: checkbox(fd, "active"),
    },
  };
}

const newVariantSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9_-]{1,39}$/, "SKU: 2 a 40 caracteres (letras, números, hífen)."),
  stock: zInt("Estoque", 0, 100_000),
});

export async function createProduct(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const product = await parseProduct(fd);
  if ("error" in product) return product.error;
  const variant = newVariantSchema.safeParse({ sku: field(fd, "sku"), stock: field(fd, "stock") });
  if (!variant.success) return fromZod(variant.error);

  const db = await getDb();
  let id: number;
  try {
    id = await db.transaction(async (tx) => {
      const [row] = await tx.insert(products).values(product.values).returning({ id: products.id });
      await tx.insert(productVariants).values({ productId: row!.id, name: "Padrão", sku: variant.data.sku, stock: variant.data.stock });
      return row!.id;
    });
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Endereço (slug) ou SKU já em uso.", { slug: "Verifique se já não existe.", sku: "Verifique se já não existe." });
    throw error;
  }
  await audit(admin, "product.create", "product", id);
  revalidateCatalog();
  redirect(`/admin/produtos/${id}?ok=criado`);
}

export async function updateProduct(productId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(productId);
  const product = await parseProduct(fd);
  if ("error" in product) return product.error;
  const db = await getDb();
  try {
    const updated = await db.update(products).set(product.values).where(eq(products.id, id)).returning({ id: products.id });
    if (updated.length === 0) return fail("Produto não encontrado.");
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { slug: "Já existe um produto com este endereço." });
    throw error;
  }
  await audit(admin, "product.update", "product", id);
  revalidateCatalog();
  return ok("Produto salvo.");
}

export async function deleteProduct(productId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const id = idSchema.parse(productId);
  if (!checkbox(fd, "confirm")) return fail("Marque a confirmação para excluir.", { confirm: "Obrigatório." });

  const db = await getDb();
  const [{ n }] = (await db.select({ n: count() }).from(orderItems).where(eq(orderItems.productId, id))) as [{ n: number }];
  if (n > 0) {
    return fail("Este produto aparece em pedidos e não pode ser excluído (o histórico precisa dele). Desative-o para tirá-lo da loja.");
  }
  const images = await db.select({ url: productImages.url }).from(productImages).where(eq(productImages.productId, id));
  const deleted = await db.delete(products).where(eq(products.id, id)).returning({ id: products.id });
  if (deleted.length === 0) return fail("Produto não encontrado.");
  await Promise.all(images.map((img) => deleteMediaFile(img.url)));
  await audit(admin, "product.delete", "product", id);
  revalidateCatalog();
  redirect("/admin/produtos?ok=excluido");
}

/* ------------------------------ variants ------------------------------ */

const variantSchema = z.object({
  name: z.string().trim().min(1, "Informe o nome da variante.").max(60, "Máximo de 60 caracteres."),
  sku: newVariantSchema.shape.sku,
  price: zOptionalMoney("Preço").pipe(z.number().int().positive("O preço deve ser maior que zero.").max(100_000_000).nullable()),
  stock: zInt("Estoque", 0, 100_000),
  position: zInt("Ordem", 0, 1000),
});

function parseVariant(fd: FormData) {
  return variantSchema.safeParse({
    name: field(fd, "name"),
    sku: field(fd, "sku"),
    price: field(fd, "price"),
    stock: field(fd, "stock"),
    position: field(fd, "position") || "0",
  });
}

export async function createVariant(productId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(productId);
  const parsed = parseVariant(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const db = await getDb();
  const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.id, id));
  if (!exists) return fail("Produto não encontrado.");
  try {
    const [row] = await db
      .insert(productVariants)
      .values({
        productId: id,
        name: parsed.data.name,
        sku: parsed.data.sku,
        priceCents: parsed.data.price,
        stock: parsed.data.stock,
        position: parsed.data.position,
      })
      .returning({ id: productVariants.id });
    await audit(admin, "variant.create", "product_variant", row!.id);
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { sku: "SKU já em uso." });
    throw error;
  }
  revalidateCatalog();
  return ok("Variante adicionada.");
}

export async function updateVariant(variantId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(variantId);
  const intent = field(fd, "intent");
  const db = await getDb();

  if (intent === "delete") {
    await requireOwner();
    const [variant] = await db.select().from(productVariants).where(eq(productVariants.id, id));
    if (!variant) return fail("Variante não encontrada.");
    const [{ siblings }] = (await db
      .select({ siblings: count() })
      .from(productVariants)
      .where(and(eq(productVariants.productId, variant.productId), ne(productVariants.id, id)))) as [{ siblings: number }];
    if (siblings === 0) return fail("O produto precisa de pelo menos uma variante.");
    const [{ used }] = (await db.select({ used: count() }).from(orderItems).where(eq(orderItems.variantId, id))) as [{ used: number }];
    if (used > 0) return fail("Esta variante aparece em pedidos e não pode ser excluída. Desative-a.");
    await db.delete(productVariants).where(eq(productVariants.id, id));
    await audit(admin, "variant.delete", "product_variant", id);
    revalidateCatalog();
    return ok("Variante excluída.");
  }

  const parsed = parseVariant(fd);
  if (!parsed.success) return fromZod(parsed.error);
  try {
    const updated = await db
      .update(productVariants)
      .set({
        name: parsed.data.name,
        sku: parsed.data.sku,
        priceCents: parsed.data.price,
        stock: parsed.data.stock,
        position: parsed.data.position,
        active: checkbox(fd, "active"),
      })
      .where(eq(productVariants.id, id))
      .returning({ id: productVariants.id });
    if (updated.length === 0) return fail("Variante não encontrada.");
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { sku: "SKU já em uso." });
    throw error;
  }
  await audit(admin, "variant.update", "product_variant", id);
  revalidateCatalog();
  return ok("Variante salva.");
}

/* ------------------------------- images ------------------------------- */

const altSchema = z.string().trim().min(3, "Descreva a imagem (texto alternativo).").max(200, "Máximo de 200 caracteres.");

/** Real photos replace the illustrative flag; it comes back only when no uploaded photo is left. */
async function refreshIllustrativeFlag(productId: number) {
  const db = await getDb();
  const images = await db.select({ url: productImages.url }).from(productImages).where(eq(productImages.productId, productId));
  const hasUploaded = images.some((i) => i.url.startsWith("/media/"));
  await db.update(products).set({ illustrativeImages: !hasUploaded }).where(eq(products.id, productId));
}

export async function uploadProductImage(productId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(productId);
  const alt = altSchema.safeParse(field(fd, "alt"));
  if (!alt.success) return fail("Revise os campos destacados.", { alt: alt.error.issues[0]!.message });
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Selecione uma imagem.", { file: "Selecione uma imagem." });

  const db = await getDb();
  const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.id, id));
  if (!exists) return fail("Produto não encontrado.");

  let url: string;
  let size: { width: number; height: number };
  try {
    if (file.size > 5 * 1024 * 1024) throw new UploadError("A imagem deve ter no máximo 5 MB.");
    const processed = await processProductImage(Buffer.from(await file.arrayBuffer()));
    url = await saveProductImage(processed);
    size = { width: processed.width, height: processed.height };
  } catch (error) {
    if (error instanceof UploadError) return fail(error.message, { file: error.message });
    throw error;
  }

  const images = await db.select({ position: productImages.position }).from(productImages).where(eq(productImages.productId, id));
  const position = images.reduce((max, i) => Math.max(max, i.position + 1), 0);
  const [row] = await db
    .insert(productImages)
    .values({ productId: id, url, alt: alt.data, width: size.width, height: size.height, position })
    .returning({ id: productImages.id });
  await refreshIllustrativeFlag(id);
  await audit(admin, "image.upload", "product_image", row!.id);
  revalidateCatalog();
  return ok("Imagem enviada e convertida para WebP.");
}

export async function updateProductImage(imageId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(imageId);
  const intent = field(fd, "intent");
  const db = await getDb();
  const [image] = await db.select().from(productImages).where(eq(productImages.id, id));
  if (!image) return fail("Imagem não encontrada.");

  if (intent === "delete") {
    await requireOwner();
    await db.delete(productImages).where(eq(productImages.id, id));
    await deleteMediaFile(image.url);
    await refreshIllustrativeFlag(image.productId);
    await audit(admin, "image.delete", "product_image", id);
    revalidateCatalog();
    return ok("Imagem excluída.");
  }

  if (intent === "up" || intent === "down") {
    const list = await db
      .select({ id: productImages.id })
      .from(productImages)
      .where(eq(productImages.productId, image.productId))
      .orderBy(asc(productImages.position), asc(productImages.id));
    const index = list.findIndex((i) => i.id === id);
    const target = intent === "up" ? index - 1 : index + 1;
    if (target >= 0 && target < list.length) {
      [list[index], list[target]] = [list[target]!, list[index]!];
      await db.transaction(async (tx) => {
        for (const [position, item] of list.entries()) {
          await tx.update(productImages).set({ position }).where(eq(productImages.id, item.id));
        }
      });
      await audit(admin, "image.reorder", "product_image", id);
      revalidateCatalog();
    }
    return ok("Ordem atualizada.");
  }

  const alt = altSchema.safeParse(field(fd, "alt"));
  if (!alt.success) return fail("Revise os campos destacados.", { alt: alt.error.issues[0]!.message });
  await db.update(productImages).set({ alt: alt.data }).where(eq(productImages.id, id));
  await audit(admin, "image.update", "product_image", id);
  revalidateCatalog();
  return ok("Texto alternativo salvo.");
}
