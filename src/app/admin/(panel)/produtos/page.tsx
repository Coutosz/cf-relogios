import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { and, asc, count, desc, eq, or, sql, type SQL } from "drizzle-orm";
import { inputClass, buttonClass } from "@/components/admin/styles";
import { Badge, ButtonLink, EmptyState, Notice, PageHeader, Pagination, Table, Td, Th } from "@/components/admin/ui";
import { formatBRL } from "@/lib/money";
import { requireAdmin } from "@/server/auth/session";
import { foldedContains } from "@/server/catalog/text-search";
import { getDb } from "@/server/db/client";
import { categories, productImages, products, productVariants } from "@/server/db/schema";

export const metadata: Metadata = { title: "Produtos" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const PAGE_SIZE = 25;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function AdminProductsPage({ searchParams }: Props) {
  await requireAdmin();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 80);
  const status = one(sp.status);
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const where: SQL[] = [];
  if (q) {
    // Same matching as the store: ignores case and accents ("ambar" finds "Âmbar").
    where.push(or(foldedContains(products.name, q), foldedContains(products.slug, q))!);
  }
  if (status === "ativos") where.push(eq(products.active, true));
  if (status === "inativos") where.push(eq(products.active, false));
  const filter = where.length ? and(...where) : undefined;

  const db = await getDb();
  const [{ total }] = (await db.select({ total: count() }).from(products).where(filter)) as [{ total: number }];
  const rows = await db
    .select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      priceCents: products.priceCents,
      active: products.active,
      featured: products.featured,
      pixEligible: products.pixEligible,
      illustrative: products.illustrativeImages,
      category: categories.name,
      stock: sql<number>`coalesce((select sum(${productVariants.stock}) from ${productVariants} where ${productVariants.productId} = ${products.id} and ${productVariants.active}), 0)::int`,
      image: sql<string | null>`(select ${productImages.url} from ${productImages} where ${productImages.productId} = ${products.id} order by ${productImages.position} limit 1)`,
    })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(filter)
    .orderBy(desc(products.active), asc(products.name))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const pageCount = Math.ceil(total / PAGE_SIZE);
  const href = (p: number) => `/admin/produtos?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader
        title="Produtos"
        description={`${total} produto(s). Produtos com pedidos não podem ser excluídos — desative-os.`}
        actions={<ButtonLink href="/admin/produtos/novo" variant="primary">Novo produto</ButtonLink>}
      />
      {one(sp.ok) === "excluido" ? <Notice>Produto excluído.</Notice> : null}

      <form role="search" className="mb-4 flex flex-wrap items-end gap-2" action="/admin/produtos">
        <label className="grow">
          <span className="sr-only">Buscar produto</span>
          <input name="q" defaultValue={q} placeholder="Buscar por nome ou endereço" className={inputClass} />
        </label>
        <label>
          <span className="sr-only">Situação</span>
          <select name="status" defaultValue={status} className={inputClass}>
            <option value="">Todos</option>
            <option value="ativos">Ativos</option>
            <option value="inativos">Inativos</option>
          </select>
        </label>
        <button className={buttonClass("secondary")}>Filtrar</button>
      </form>

      {rows.length === 0 ? (
        <EmptyState>Nenhum produto encontrado.</EmptyState>
      ) : (
        <Table
          caption="Lista de produtos"
          head={
            <tr>
              <Th>Produto</Th>
              <Th>Categoria</Th>
              <Th className="text-right">Preço</Th>
              <Th className="text-right">Estoque</Th>
              <Th>Situação</Th>
            </tr>
          }
        >
          {rows.map((p) => (
            <tr key={p.id} className="hover:bg-ink-3/50">
              <Td>
                <div className="flex items-center gap-3">
                  {p.image ? (
                    <Image src={p.image} alt="" width={40} height={50} sizes="40px" className="h-[50px] w-10 object-cover" />
                  ) : (
                    <span className="block h-[50px] w-10 bg-ink-3" aria-hidden="true" />
                  )}
                  <div>
                    <Link href={`/admin/produtos/${p.id}`} className="text-ivory hover:text-gold hover:underline">
                      {p.name}
                    </Link>
                    <p className="text-xs text-mist">/{p.slug}</p>
                  </div>
                </div>
              </Td>
              <Td className="text-mist">{p.category ?? "—"}</Td>
              <Td className="text-right tabular-nums">{formatBRL(p.priceCents)}</Td>
              <Td className={`text-right tabular-nums ${p.stock === 0 ? "text-danger" : ""}`}>{p.stock}</Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  <Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Ativo" : "Inativo"}</Badge>
                  {p.featured ? <Badge tone="gold">Destaque</Badge> : null}
                  {!p.pixEligible ? <Badge>Sem PIX</Badge> : null}
                  {p.illustrative ? <Badge>Fotos ilustrativas</Badge> : null}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination page={page} pageCount={pageCount} makeHref={href} />
    </>
  );
}
