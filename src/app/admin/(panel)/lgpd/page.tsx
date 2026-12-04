import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { AdminForm } from "@/components/admin/form";
import { SelectField, SubmitButton } from "@/components/admin/fields";
import { buttonClass, inputClass } from "@/components/admin/styles";
import { Badge, EmptyState, PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/server/admin/forms";
import { updateDataRequestStatus } from "@/server/admin/lgpd-actions";
import { requireAdmin } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { dataSubjectRequests } from "@/server/db/schema";

export const metadata: Metadata = { title: "Solicitações LGPD" };

const TYPE_LABEL: Record<string, string> = {
  access: "Acesso aos dados",
  correction: "Correção",
  deletion: "Exclusão",
  portability: "Portabilidade",
  revoke_consent: "Revogação de consentimento",
  other: "Outro",
};
const STATUS_OPTIONS = [
  { value: "open", label: "Aberta" },
  { value: "in_progress", label: "Em andamento" },
  { value: "done", label: "Concluída" },
  { value: "rejected", label: "Recusada (com justificativa)" },
];
type Status = "open" | "in_progress" | "done" | "rejected";

export default async function AdminLgpdPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const admin = await requireAdmin();
  const isOwner = admin.role === "owner";
  // Closing a request (done / rejected) is reserved to the owner.
  const editableOptions = isOwner ? STATUS_OPTIONS : STATUS_OPTIONS.filter((o) => o.value === "open" || o.value === "in_progress");
  const raw = (await searchParams).status;
  const status = STATUS_OPTIONS.some((o) => o.value === raw) ? (raw as Status) : null;
  const db = await getDb();
  const rows = await db
    .select()
    .from(dataSubjectRequests)
    .where(status ? eq(dataSubjectRequests.status, status) : undefined)
    .orderBy(desc(dataSubjectRequests.createdAt))
    .limit(200);

  return (
    <>
      <PageHeader
        title="Solicitações de titulares (LGPD)"
        description="Pedidos enviados pela página “Seus dados”. Confirme a identidade antes de entregar ou excluir dados e responda pelo e-mail informado. O envio de e-mails pelo sistema ainda não está configurado."
      />
      <form action="/admin/lgpd" className="mb-4 flex items-end gap-2">
        <label>
          <span className="sr-only">Situação</span>
          <select name="status" defaultValue={status ?? ""} className={inputClass}>
            <option value="">Todas</option>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button className={buttonClass("secondary")}>Filtrar</button>
      </form>
      {rows.length === 0 ? (
        <EmptyState>Nenhuma solicitação.</EmptyState>
      ) : (
        <ul className="grid gap-3">
          {rows.map((r) => (
            <li key={r.id} className="border border-line bg-ink-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  <strong>LGPD-{String(r.id).padStart(6, "0")}</strong> · {TYPE_LABEL[r.type]} · {formatDateTime(r.createdAt)}
                </p>
                <Badge tone={r.status === "open" ? "gold" : r.status === "done" ? "success" : "neutral"}>
                  {STATUS_OPTIONS.find((o) => o.value === r.status)?.label}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-mist">
                {r.name} · {r.email}
              </p>
              <p className="mt-2 whitespace-pre-wrap text-sm">{r.message}</p>
              {isOwner || r.status === "open" || r.status === "in_progress" ? (
                <AdminForm action={updateDataRequestStatus.bind(null, r.id)} label={`Atualizar solicitação ${r.id}`} className="mt-3 flex flex-wrap items-end gap-3">
                  <SelectField name="status" label="Situação" defaultValue={r.status} options={editableOptions} />
                  <SubmitButton variant="secondary">Atualizar</SubmitButton>
                  {!isOwner ? <p className="text-xs text-mist">Somente a dona pode concluir ou recusar.</p> : null}
                </AdminForm>
              ) : null}
              {r.resolvedAt ? <p className="mt-2 text-xs text-mist">Encerrada em {formatDateTime(r.resolvedAt)}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
