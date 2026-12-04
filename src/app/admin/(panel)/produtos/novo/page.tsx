import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { AdminForm } from "@/components/admin/form";
import { SubmitButton, TextField } from "@/components/admin/fields";
import { ProductFields } from "@/components/admin/product-fields";
import { Card, PageHeader } from "@/components/admin/ui";
import { createProduct } from "@/server/admin/product-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { categories } from "@/server/db/schema";

export const metadata: Metadata = { title: "Novo produto" };

export default async function NewProductPage() {
  await requireAdmin();
  const db = await getDb();
  const cats = await db.select({ id: categories.id, name: categories.name }).from(categories).orderBy(asc(categories.position));
  return (
    <>
      <PageHeader title="Novo produto" description="Depois de criar, você poderá enviar fotos e adicionar variantes." />
      <Card>
        <AdminForm action={createProduct} label="Novo produto" className="grid gap-6">
          <ProductFields categories={cats} />
          <fieldset className="grid gap-4 md:grid-cols-2">
            <legend className="mb-2 text-sm font-semibold uppercase tracking-wider text-ivory">Estoque inicial</legend>
            <TextField name="sku" label="SKU" required maxLength={40} placeholder="CF-EBA-01" hint="Código interno único da variante “Padrão”." />
            <TextField name="stock" label="Quantidade em estoque" type="number" min={0} required defaultValue={0} />
          </fieldset>
          <div>
            <SubmitButton>Criar produto</SubmitButton>
          </div>
        </AdminForm>
      </Card>
    </>
  );
}
