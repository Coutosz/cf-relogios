"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { audit, requireAdmin, requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { dataSubjectRequests, newsletterSubscribers } from "@/server/db/schema";
import { checkbox, fail, field, ok } from "./forms";

const idSchema = z.coerce.number().int().positive().max(2_147_483_647);
const STATUSES = ["open", "in_progress", "done", "rejected"] as const;

/**
 * Moves a data-subject request between states. Anyone in the panel may set it "open" or
 * "in_progress"; closing it ("done" / "rejected") — or reopening a closed one — is reserved to
 * the owner (SEC-12), who answers for the request. Audited.
 */
export async function updateDataRequestStatus(requestId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  let admin = await requireAdmin();
  const id = idSchema.parse(requestId);
  const status = z.enum(STATUSES).safeParse(field(fd, "status"));
  if (!status.success) return fail("Situação inválida.");
  const closed = status.data === "done" || status.data === "rejected";
  const db = await getDb();
  const [current] = await db.select({ status: dataSubjectRequests.status }).from(dataSubjectRequests).where(eq(dataSubjectRequests.id, id));
  if (!current) return fail("Solicitação não encontrada.");
  const wasClosed = current.status === "done" || current.status === "rejected";
  if (closed || wasClosed) admin = await requireOwner();
  const rows = await db
    .update(dataSubjectRequests)
    .set({ status: status.data, resolvedAt: closed ? new Date() : null })
    .where(eq(dataSubjectRequests.id, id))
    .returning({ id: dataSubjectRequests.id });
  if (rows.length === 0) return fail("Solicitação não encontrada.");
  await audit(admin, `lgpd_request.${status.data}`, "data_subject_request", id);
  revalidatePath("/admin/lgpd");
  return ok("Situação atualizada.");
}

/** Erases a subscriber (e.g. to fulfil a deletion request). Owner only. */
export async function deleteSubscriber(subscriberId: number, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const id = idSchema.parse(subscriberId);
  if (!checkbox(fd, "confirm")) return fail("Marque a confirmação.", { confirm: "Obrigatório." });
  const db = await getDb();
  const rows = await db.delete(newsletterSubscribers).where(eq(newsletterSubscribers.id, id)).returning({ id: newsletterSubscribers.id });
  if (rows.length === 0) return fail("Inscrito não encontrado.");
  await audit(admin, "newsletter.delete", "newsletter_subscriber", id);
  revalidatePath("/admin/newsletter");
  return ok("Inscrição excluída.");
}
