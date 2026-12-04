import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { CategoryFields } from "@/components/admin/category-fields";
import { AdminForm } from "@/components/admin/form";
import { Checkbox, SubmitButton } from "@/components/admin/fields";
import { Card, PageHeader } from "@/components/admin/ui";
import { deleteCategory, updateCategory } from "@/server/admin/category-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { categories } from "@/server/db/schema";

export const metadata: Metadata = { title: "Editar categoria" };

export default async function EditCategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const db = await getDb();
  const [category] = await db.select().from(categories).where(eq(categories.id, id));
  if (!category) notFound();

  return (
    <>
      <PageHeader
        title={category.name}
        description={
          <Link href="/admin/categorias" className="text-gold hover:underline">
            ← Categorias
          </Link>
        }
      />
      <div className="grid gap-6">
        <Card title="Categoria">
          <AdminForm action={updateCategory.bind(null, category.id)} label="Dados da categoria" className="grid gap-4">
            <CategoryFields category={category} />
            <div>
              <SubmitButton>Salvar</SubmitButton>
            </div>
          </AdminForm>
        </Card>
        {admin.role === "owner" ? (
          <Card title="Excluir categoria" description="Os produtos desta categoria continuam na loja, mas ficam sem categoria.">
            <AdminForm action={deleteCategory.bind(null, category.id)} label="Excluir categoria" className="flex flex-wrap items-end gap-4">
              <Checkbox name="confirm" label="Confirmo a exclusão desta categoria." required />
              <SubmitButton variant="danger">Excluir</SubmitButton>
            </AdminForm>
          </Card>
        ) : null}
      </div>
    </>
  );
}
