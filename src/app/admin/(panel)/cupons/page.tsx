import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { Badge, ButtonLink, EmptyState, Notice, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { formatBps, formatBRL } from "@/lib/money";
import { formatDateTime } from "@/server/admin/forms";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { coupons } from "@/server/db/schema";

export const metadata: Metadata = { title: "Cupons" };

export default async function AdminCouponsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const db = await getDb();
  const rows = await db.select().from(coupons).orderBy(desc(coupons.active), desc(coupons.createdAt));
  const now = new Date();
  return (
    <>
      <PageHeader title="Cupons" actions={<ButtonLink href="/admin/cupons/novo" variant="primary">Novo cupom</ButtonLink>} />
      {sp.ok === "excluido" ? <Notice>Cupom excluído.</Notice> : null}
      {rows.length === 0 ? (
        <EmptyState>Nenhum cupom cadastrado.</EmptyState>
      ) : (
        <Table caption="Cupons" head={<tr><Th>Código</Th><Th>Desconto</Th><Th>Mínimo</Th><Th>Usos</Th><Th>Validade</Th><Th>Situação</Th></tr>}>
          {rows.map((c) => {
            const expired = c.endsAt !== null && c.endsAt < now;
            const exhausted = c.maxUses !== null && c.usedCount >= c.maxUses;
            return (
              <tr key={c.id}>
                <Td>
                  <Link href={`/admin/cupons/${c.id}`} className="font-medium hover:text-gold hover:underline">
                    {c.code}
                  </Link>
                </Td>
                <Td>{c.type === "percent" ? formatBps(c.value) : formatBRL(c.value)}</Td>
                <Td className="text-mist">{c.minSubtotalCents ? formatBRL(c.minSubtotalCents) : "—"}</Td>
                <Td className="tabular-nums">
                  {c.usedCount}
                  {c.maxUses !== null ? ` / ${c.maxUses}` : ""}
                </Td>
                <Td className="whitespace-nowrap text-xs text-mist">
                  {c.startsAt ? `de ${formatDateTime(c.startsAt)}` : ""} {c.endsAt ? `até ${formatDateTime(c.endsAt)}` : c.startsAt ? "" : "sem prazo"}
                </Td>
                <Td>
                  {!c.active ? <Badge>Inativo</Badge> : expired ? <Badge tone="danger">Expirado</Badge> : exhausted ? <Badge tone="danger">Esgotado</Badge> : <Badge tone="success">Ativo</Badge>}
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
