import "server-only";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, type AdminUser } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { productImages, products } from "@/server/db/schema";
import { processProductImage, saveProductImage, UPLOAD_ERRORS, UploadError, type UploadErrorCode } from "@/server/media/storage";

/**
 * Product photo helpers shared by the admin server actions and the upload route
 * (POST /api/admin/products/[id]/images). Callers authenticate; nothing here does.
 */

export const altSchema = z.string().trim().min(3, "Descreva a imagem (texto alternativo).").max(200, "Máximo de 200 caracteres.");

/** Real photos replace the illustrative flag; it comes back only when no uploaded photo is left. */
export async function refreshIllustrativeFlag(productId: number) {
  const db = await getDb();
  const images = await db.select({ url: productImages.url }).from(productImages).where(eq(productImages.productId, productId));
  const hasUploaded = images.some((i) => i.url.startsWith("/media/"));
  await db.update(products).set({ illustrativeImages: !hasUploaded }).where(eq(products.id, productId));
}

/** Outcome of an upload; the code goes in `?imagem=` on the product page. */
export type ImageUploadResult = "enviada" | "alt" | "produto" | UploadErrorCode;

/** The notice the product page shows for `?imagem=<code>` (unknown codes show nothing). */
export function imageUploadNotice(code: unknown): { ok: boolean; message: string } | null {
  if (code === "enviada") return { ok: true, message: "Imagem enviada e convertida para WebP." };
  if (code === "alt") return { ok: false, message: "Descreva a imagem no texto alternativo (de 3 a 200 caracteres) e envie de novo." };
  if (typeof code === "string" && Object.hasOwn(UPLOAD_ERRORS, code)) return { ok: false, message: UPLOAD_ERRORS[code as UploadErrorCode] };
  return null;
}

/** Validates, converts (WebP, no metadata), stores and records one product photo. */
export async function addProductImage(
  admin: AdminUser,
  productId: number,
  altInput: FormDataEntryValue | null,
  file: FormDataEntryValue | null,
): Promise<ImageUploadResult> {
  const alt = altSchema.safeParse(typeof altInput === "string" ? altInput : "");
  if (!alt.success) return "alt";
  if (!(file instanceof File) || file.size === 0) return "arquivo";

  const db = await getDb();
  const [exists] = await db.select({ id: products.id }).from(products).where(eq(products.id, productId));
  if (!exists) return "produto";

  let url: string;
  let size: { width: number; height: number };
  try {
    const processed = await processProductImage(Buffer.from(await file.arrayBuffer()));
    url = await saveProductImage(processed);
    size = { width: processed.width, height: processed.height };
  } catch (error) {
    if (error instanceof UploadError) return error.code;
    throw error;
  }

  const images = await db.select({ position: productImages.position }).from(productImages).where(eq(productImages.productId, productId));
  const position = images.reduce((max, i) => Math.max(max, i.position + 1), 0);
  const [row] = await db
    .insert(productImages)
    .values({ productId, url, alt: alt.data, width: size.width, height: size.height, position })
    .returning({ id: productImages.id });
  await refreshIllustrativeFlag(productId);
  await audit(admin, "image.upload", "product_image", row!.id);
  revalidatePath("/", "layout");
  return "enviada";
}
