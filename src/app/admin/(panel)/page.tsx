import type { Metadata } from "next";
import Link from "next/link";
import { Card, EmptyState, Notice, PageHeader, Stat, Table, Td, Th } from "@/components/admin/ui";
import { formatBRL } from "@/lib/money";
import { getDashboard } from "@/server/admin/dashboard";
import { requireAdmin } from "@/server/auth/session";

export const metadata: Metadata = { title: "Painel" };

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireAdmin();
  const sp = await searchParams;
  const d = await getDashboard();
  const max = Math.max(1, ...d.daily.map((x) => x.revenueCents));

  return (
    <>
      <PageHeader title={`Olá, ${admin.name.split(" ")[0]}`} description={`Vendas dos últimos ${d.periodDays} dias — somente pedidos pagos (estornados, cancelados e expirados não entram).`} />
      {sp.erro === "permissao" ? <Notice tone="danger">Esta área é restrita ao proprietário da loja.</Notice> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Faturamento" value={formatBRL(d.revenueCents)} hint={`${d.periodDays} dias`} />
        <Stat label="Pedidos pagos" value={d.orderCount} />
        <Stat label="Ticket médio" value={d.orderCount ? formatBRL(d.averageTicketCents) : "—"} />
        <Stat label="A enviar" value={d.toShip} hint={<Link href="/admin/pedidos?status=paid" className="text-gold hover:underline">ver pedidos pagos</Link>} />
      </div>

      {d.needsReview || d.pendingPayment || d.openDataRequests ? (
        <ul className="mt-4 grid gap-2 text-sm">
          {d.needsReview ? (
            <li className="border border-danger/60 px-3 py-2 text-danger">
              {d.needsReview} pedido(s) requerem atenção —{" "}
              <Link href="/admin/pedidos?revisao=1" className="underline">revisar</Link>
            </li>
          ) : null}
          {d.pendingPayment ? (
            <li className="border border-line px-3 py-2 text-mist">
              {d.pendingPayment} pedido(s) aguardando pagamento —{" "}
              <Link href="/admin/pedidos?status=pending_payment" className="text-gold underline">ver</Link>
            </li>
          ) : null}
          {d.openDataRequests ? (
            <li className="border border-gold/60 px-3 py-2 text-gold">
              {d.openDataRequests} solicitação(ões) LGPD em aberto — <Link href="/admin/lgpd" className="underline">responder</Link>
            </li>
          ) : null}
        </ul>
      ) : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Faturamento por dia">
          {d.daily.length === 0 ? (
            <EmptyState>Nenhuma venda paga no período.</EmptyState>
          ) : (
            <Table caption="Faturamento diário" head={<tr><Th>Dia</Th><Th className="text-right">Pedidos</Th><Th className="text-right">Faturamento</Th><Th className="w-1/3"><span className="sr-only">Proporção</span></Th></tr>}>
              {d.daily.map((x) => (
                <tr key={x.day}>
                  <Td className="whitespace-nowrap">{x.day.split("-").reverse().join("/")}</Td>
                  <Td className="text-right tabular-nums">{x.orders}</Td>
                  <Td className="text-right tabular-nums">{formatBRL(x.revenueCents)}</Td>
                  <Td>
                    <div className="h-2 bg-gold/80" style={{ width: `${Math.max(2, Math.round((x.revenueCents / max) * 100))}%` }} aria-hidden="true" />
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Produtos mais vendidos">
          {d.topProducts.length === 0 ? (
            <EmptyState>Sem vendas pagas no período.</EmptyState>
          ) : (
            <Table caption="Mais vendidos" head={<tr><Th>Produto</Th><Th className="text-right">Unidades</Th><Th className="text-right">Receita</Th></tr>}>
              {d.topProducts.map((p) => (
                <tr key={p.name}>
                  <Td>{p.name}</Td>
                  <Td className="text-right tabular-nums">{p.units}</Td>
                  <Td className="text-right tabular-nums">{formatBRL(p.revenueCents)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Estoque baixo" description="Variantes ativas com 2 unidades ou menos.">
          {d.lowStock.length === 0 ? (
            <EmptyState>Nenhuma variante com estoque baixo.</EmptyState>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {d.lowStock.map((v, i) => (
                <li key={i} className="flex justify-between py-2">
                  <Link href={`/admin/produtos/${v.productId}`} className="hover:text-gold hover:underline">
                    {v.product} <span className="text-mist">· {v.variant}</span>
                  </Link>
                  <span className={v.stock === 0 ? "text-danger" : "text-gold"}>{v.stock === 0 ? "esgotado" : `${v.stock} un.`}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
