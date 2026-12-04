import type { Metadata } from "next";
import { count, desc, ilike, isNull } from "drizzle-orm";
import { AdminForm } from "@/components/admin/form";
import { Checkbox, SubmitButton } from "@/components/admin/fields";
import { buttonClass, inputClass } from "@/components/admin/styles";
import { Badge, EmptyState, PageHeader, Table, Td, Th } from "@/components/admin/ui";
import { formatDateTime } from "@/server/admin/forms";
import { deleteSubscriber } from "@/server/admin/lgpd-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { newsletterSubscribers } from "@/server/db/schema";

export const metadata: Metadata = { title: "Newsletter" };

export default async function AdminNewsletterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireAdmin();
  const q = typeof (await searchParams).q === "string" ? String((await searchParams).q).trim().slice(0, 120) : "";
  const db = await getDb();
  const [{ active }] = (await db.select({ active: count() }).from(newsletterSubscribers).where(isNull(newsletterSubscribers.unsubscribedAt))) as [{ active: number }];
  const rows = await db
    .select()
    .from(newsletterSubscribers)
    .where(q ? ilike(newsletterSubscribers.email, `%${q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`) : undefined)
    .orderBy(desc(newsletterSubscribers.consentedAt))
    .limit(200);

  return (
    <>
      <PageHeader
        title="Newsletter"
        description={`${active} inscrição(ões) ativa(s). Cada registro guarda a versão do texto de consentimento aceito. Nenhum e-mail é enviado pelo sistema ainda (provedor de e-mail pendente).`}
      />
      <form role="search" action="/admin/newsletter" className="mb-4 flex items-end gap-2">
        <label className="grow">
          <span className="sr-only">Buscar e-mail</span>
          <input name="q" defaultValue={q} placeholder="Buscar e-mail" className={inputClass} />
        </label>
        <button className={buttonClass("secondary")}>Buscar</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState>Nenhuma inscrição.</EmptyState>
      ) : (
        <Table caption="Inscritos" head={<tr><Th>E-mail</Th><Th>Consentimento</Th><Th>Situação</Th>{admin.role === "owner" ? <Th>Excluir</Th> : null}</tr>}>
          {rows.map((s) => (
            <tr key={s.id}>
              <Td>{s.email}</Td>
              <Td className="text-xs text-mist">
                {formatDateTime(s.consentedAt)}
                <br />
                {s.consentVersion}
              </Td>
              <Td>{s.unsubscribedAt ? <Badge>Cancelada em {formatDateTime(s.unsubscribedAt)}</Badge> : <Badge tone="success">Ativa</Badge>}</Td>
              {admin.role === "owner" ? (
                <Td>
                  <AdminForm action={deleteSubscriber.bind(null, s.id)} label={`Excluir ${s.email}`} className="flex items-center gap-2">
                    <Checkbox name="confirm" label="Confirmo" required />
                    <SubmitButton variant="danger">Excluir</SubmitButton>
                  </AdminForm>
                </Td>
              ) : null}
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
