import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { EmptyState, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { formatDateTime } from "@/server/admin/forms";
import { requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { adminAuditLog, adminUsers } from "@/server/db/schema";

export const metadata: Metadata = { title: "Auditoria" };

export default async function AdminAuditPage() {
  await requireOwner();
  const db = await getDb();
  const rows = await db
    .select({ id: adminAuditLog.id, action: adminAuditLog.action, entity: adminAuditLog.entity, entityId: adminAuditLog.entityId, createdAt: adminAuditLog.createdAt, email: adminUsers.email })
    .from(adminAuditLog)
    .leftJoin(adminUsers, eq(adminUsers.id, adminAuditLog.userId))
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(300);
  return (
    <>
      <PageHeader title="Registro de auditoria" description="Últimas 300 ações feitas no painel (entradas, saídas e alterações)." />
      {rows.length === 0 ? (
        <EmptyState>Nenhum registro.</EmptyState>
      ) : (
        <Table caption="Auditoria" head={<tr><Th>Quando</Th><Th>Quem</Th><Th>Ação</Th><Th>Registro</Th></tr>}>
          {rows.map((r) => (
            <tr key={r.id}>
              <Td className="whitespace-nowrap text-mist">{formatDateTime(r.createdAt)}</Td>
              <Td>{r.email ?? "—"}</Td>
              <Td className="font-mono text-xs">{r.action}</Td>
              <Td className="font-mono text-xs text-mist">
                {r.entity}
                {r.entityId ? ` #${r.entityId}` : ""}
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
