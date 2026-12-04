import type { Metadata } from "next";
import Link from "next/link";
import { and, count, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { buttonClass, inputClass } from "@/components/admin/styles";
import { Badge, EmptyState, ORDER_STATUS_LABEL, OrderStatusBadge, PageHeader, Pagination, Table, Td, Th } from "@/components/admin/ui";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/server/admin/forms";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { ORDER_STATUSES, orders, type OrderStatus } from "@/server/db/schema";
import { maybeExpireStaleOrders } from "@/server/orders/expiration";
import { formatOrderNumber, parseOrderNumber } from "@/server/orders/format";

export const metadata: Metadata = { title: "Pedidos" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const PAGE_SIZE = 30;
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireAdmin();
  await maybeExpireStaleOrders();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 120);
  const status = one(sp.status);
  const review = one(sp.revisao) === "1";
  const page = Math.max(1, Number(one(sp.page)) || 1);

  const where: SQL[] = [];
  if ((ORDER_STATUSES as readonly string[]).includes(status)) where.push(eq(orders.status, status as OrderStatus));
  if (review) where.push(eq(orders.needsReview, true));
  if (q) {
    const number = parseOrderNumber(q);
    const term = `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    where.push(number ? eq(orders.number, number) : or(ilike(orders.customerEmail, term), ilike(orders.customerName, term))!);
  }
  const filter = where.length ? and(...where) : undefined;

  const db = await getDb();
  const [{ total }] = (await db.select({ total: count() }).from(orders).where(filter)) as [{ total: number }];
  const rows = await db
    .select({
      id: orders.id,
      number: orders.number,
      status: orders.status,
      createdAt: orders.createdAt,
      customerName: orders.customerName,
      customerEmail: orders.customerEmail,
      totalCents: orders.totalCents,
      paymentMethod: orders.paymentMethod,
      paymentProvider: orders.paymentProvider,
      needsReview: orders.needsReview,
      shipUf: orders.shipUf,
    })
    .from(orders)
    .where(filter)
    .orderBy(desc(orders.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const params = (p: number) =>
    `/admin/pedidos?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(review ? { revisao: "1" } : {}), page: String(p) })}`;

  return (
    <>
      <PageHeader title="Pedidos" description={`${total} pedido(s). Pedidos não pagos expiram automaticamente e devolvem o estoque.`} />
      <form role="search" action="/admin/pedidos" className="mb-4 flex flex-wrap items-end gap-2">
        <label className="grow">
          <span className="sr-only">Buscar pedido</span>
          <input name="q" defaultValue={q} placeholder="Número (CF-000123), e-mail ou nome" className={inputClass} />
        </label>
        <label>
          <span className="sr-only">Situação</span>
          <select name="status" defaultValue={status} className={inputClass}>
            <option value="">Todas as situações</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 px-2 text-sm text-mist">
          <input type="checkbox" name="revisao" value="1" defaultChecked={review} className="size-4 accent-gold" />
          Requer atenção
        </label>
        <button className={buttonClass("secondary")}>Filtrar</button>
      </form>

      {rows.length === 0 ? (
        <EmptyState>Nenhum pedido encontrado.</EmptyState>
      ) : (
        <Table
          caption="Pedidos"
          head={
            <tr>
              <Th>Pedido</Th>
              <Th>Data</Th>
              <Th>Cliente</Th>
              <Th>Pagamento</Th>
              <Th className="text-right">Total</Th>
              <Th>Situação</Th>
            </tr>
          }
        >
          {rows.map((o) => (
            <tr key={o.id} className="hover:bg-ink-3/50">
              <Td>
                <Link href={`/admin/pedidos/${o.id}`} className="font-medium text-ivory hover:text-gold hover:underline">
                  {formatOrderNumber(o.number)}
                </Link>
              </Td>
              <Td className="whitespace-nowrap text-mist">{formatDateTime(o.createdAt)}</Td>
              <Td>
                {o.customerName}
                <p className="text-xs text-mist">
                  {o.customerEmail} · {o.shipUf}
                </p>
              </Td>
              <Td className="text-mist">
                {o.paymentMethod === "pix" ? "PIX" : "Cartão"}
                {o.paymentProvider === "fake" ? <span className="ml-1"><Badge>teste</Badge></span> : null}
              </Td>
              <Td className="text-right tabular-nums">{formatBRL(o.totalCents)}</Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  <OrderStatusBadge status={o.status} />
                  {o.needsReview ? <Badge tone="danger">Requer atenção</Badge> : null}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
      <Pagination page={page} pageCount={Math.ceil(total / PAGE_SIZE)} makeHref={params} />
    </>
  );
}
