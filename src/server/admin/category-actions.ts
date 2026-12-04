"use server";

import { count, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { audit, requireAdmin, requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { categories, products } from "@/server/db/schema";
import { checkbox, fail, field, fromZod, isUniqueViolation, ok, zInt, zOptionalText, zSlug } from "./forms";

const idSchema = z.coerce.number().int().positive().max(2_147_483_647);

const categorySchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(60, "Máximo de 60 caracteres."),
  slug: zSlug,
  description: zOptionalText(400),
  coverImage: zOptionalText(300).refine(
    (v) => v === null || /^\/(products|media|brand)\/[A-Za-z0-9/_.-]+\.(webp|jpg|jpeg|png|avif)$/.test(v) && !v.includes(".."),
    "Use um caminho de imagem do site, ex.: /media/products/arquivo.webp",
  ),
  position: zInt("Ordem", 0, 1000),
});

function parse(fd: FormData) {
  return categorySchema.safeParse({
    name: field(fd, "name"),
    slug: field(fd, "slug"),
    description: field(fd, "description"),
    coverImage: field(fd, "coverImage"),
    position: field(fd, "position") || "0",
  });
}

export async function createCategory(_prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const parsed = parse(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const db = await getDb();
  let id: number;
  try {
    const [row] = await db.insert(categories).values({ ...parsed.data, active: checkbox(fd, "active") }).returning({ id: categories.id });
    id = row!.id;
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { slug: "Já existe uma categoria com este endereço." });
    throw error;
  }
  await audit(admin, "category.create", "category", id);
  revalidatePath("/", "layout");
  return ok("Categoria criada.");
}

export async function updateCategory(categoryId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = idSchema.parse(categoryId);
  const parsed = parse(fd);
  if (!parsed.success) return fromZod(parsed.error);
  const db = await getDb();
  try {
    const rows = await db
      .update(categories)
      .set({ ...parsed.data, active: checkbox(fd, "active") })
      .where(eq(categories.id, id))
      .returning({ id: categories.id });
    if (rows.length === 0) return fail("Categoria não encontrada.");
  } catch (error) {
    if (isUniqueViolation(error)) return fail("Revise os campos destacados.", { slug: "Já existe uma categoria com este endereço." });
    throw error;
  }
  await audit(admin, "category.update", "category", id);
  revalidatePath("/", "layout");
  return ok("Categoria salva.");
}

export async function deleteCategory(categoryId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const id = idSchema.parse(categoryId);
  if (!checkbox(fd, "confirm")) return fail("Marque a confirmação para excluir.", { confirm: "Obrigatório." });
  const db = await getDb();
  const [{ n }] = (await db.select({ n: count() }).from(products).where(eq(products.categoryId, id))) as [{ n: number }];
  const rows = await db.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id });
  if (rows.length === 0) return fail("Categoria não encontrada.");
  await audit(admin, "category.delete", "category", id);
  revalidatePath("/", "layout");
  redirect(`/admin/categorias?ok=excluida&sem_categoria=${n}`);
}
