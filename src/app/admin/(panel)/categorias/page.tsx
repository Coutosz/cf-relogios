import type { Metadata } from "next";
import Link from "next/link";
import { asc, count, eq } from "drizzle-orm";
import { CategoryFields } from "@/components/admin/category-fields";
import { AdminForm } from "@/components/admin/form";
import { SubmitButton } from "@/components/admin/fields";
import { Badge, Card, EmptyState, Notice, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { createCategory } from "@/server/admin/category-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { categories, products } from "@/server/db/schema";

export const metadata: Metadata = { title: "Categorias" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function AdminCategoriesPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await getDb();
  const rows = await db
    .select({ id: categories.id, name: categories.name, slug: categories.slug, active: categories.active, position: categories.position, products: count(products.id) })
    .from(categories)
    .leftJoin(products, eq(products.categoryId, categories.id))
    .groupBy(categories.id)
    .orderBy(asc(categories.position), asc(categories.name));

  return (
    <>
      <PageHeader title="Categorias" description="Organizam o catálogo e os filtros da loja." />
      {sp.ok === "excluida" ? (
        <Notice>Categoria excluída. {Number(sp.sem_categoria) > 0 ? `${sp.sem_categoria} produto(s) ficaram sem categoria.` : ""}</Notice>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div>
          {rows.length === 0 ? (
            <EmptyState>Nenhuma categoria cadastrada.</EmptyState>
          ) : (
            <Table caption="Categorias" head={<tr><Th>Nome</Th><Th>Endereço</Th><Th className="text-right">Produtos</Th><Th>Situação</Th></tr>}>
              {rows.map((c) => (
                <tr key={c.id}>
                  <Td>
                    <Link href={`/admin/categorias/${c.id}`} className="hover:text-gold hover:underline">
                      {c.name}
                    </Link>
                  </Td>
                  <Td className="text-mist">/{c.slug}</Td>
                  <Td className="text-right tabular-nums">{c.products}</Td>
                  <Td>
                    <Badge tone={c.active ? "success" : "neutral"}>{c.active ? "Ativa" : "Inativa"}</Badge>
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <Card title="Nova categoria">
          <AdminForm action={createCategory} label="Nova categoria" className="grid gap-4">
            <CategoryFields />
            <div>
              <SubmitButton>Criar categoria</SubmitButton>
            </div>
          </AdminForm>
        </Card>
      </div>
    </>
  );
}
