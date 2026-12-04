"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { AdminFormState } from "@/components/admin/form-state";
import { audit, requireAdmin, requireOwner } from "@/server/auth/session";
import { getDb } from "@/server/db/client";
import { ORDER_STATUSES, orders, paymentEvents } from "@/server/db/schema";
import { appendNote } from "@/server/orders/format";
import { randomToken, sha256 } from "@/server/security/crypto";
import { releaseOrderStock } from "@/server/orders/stock";
import { ANONYMIZABLE_STATUSES, canTransition, OWNER_ONLY_TARGETS, RELEASES_STOCK } from "@/server/orders/transitions";
import { checkbox, fail, field, ok } from "./forms";

const orderIdSchema = z.uuid();

function revalidateOrder(id: string) {
  revalidatePath(`/admin/pedidos/${id}`);
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin");
}

export async function changeOrderStatus(orderId: string, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = orderIdSchema.parse(orderId);
  const to = z.enum(ORDER_STATUSES).safeParse(field(fd, "to"));
  if (!to.success) return fail("Situação inválida.");
  if (OWNER_ONLY_TARGETS.includes(to.data)) await requireOwner();
  if (to.data === "refunded" && !checkbox(fd, "confirmRefund")) {
    return fail("Confirme que o estorno já foi feito no provedor de pagamento.", { confirmRefund: "Obrigatório." });
  }
  if (to.data === "cancelled" && !checkbox(fd, "confirmCancel")) {
    return fail("Confirme o cancelamento.", { confirmCancel: "Obrigatório." });
  }
  const tracking = field(fd, "trackingCode").trim().slice(0, 60);
  if (tracking && !/^[A-Za-z0-9 ._/-]{4,60}$/.test(tracking)) {
    return fail("Código de rastreio inválido.", { trackingCode: "Use letras, números e hífens." });
  }

  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
    if (!order) return fail("Pedido não encontrado.");
    if (!canTransition(order.status, to.data)) {
      return fail(`Não é possível mudar de “${order.status}” para “${to.data}”. Atualize a página.`);
    }
    await tx
      .update(orders)
      .set({
        status: to.data,
        ...(to.data === "shipped" && tracking ? { trackingCode: tracking } : {}),
        adminNotes: appendNote(order.adminNotes, `Situação alterada de ${order.status} para ${to.data} por ${admin.email}.`),
      })
      .where(eq(orders.id, id));
    if (RELEASES_STOCK.includes(to.data)) await releaseOrderStock(tx, id);
    return ok("Situação atualizada.");
  });
  if (result.status === "success") {
    await audit(admin, `order.status.${to.data}`, "order", id);
    revalidateOrder(id);
  }
  return result;
}

/**
 * Owner-only escape hatch for a payment that was approved at the provider but held for
 * review (e.g. PIX order paid with Mercado Pago balance). Requires a recorded approved event.
 */
export async function confirmReviewedPayment(orderId: string, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const id = orderIdSchema.parse(orderId);
  if (!checkbox(fd, "confirmPayment")) return fail("Confirme que conferiu o pagamento no provedor.", { confirmPayment: "Obrigatório." });
  const db = await getDb();
  const result = await db.transaction(async (tx) => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, id)).for("update");
    if (!order || order.status !== "pending_payment" || !order.needsReview) return fail("Este pedido não está aguardando revisão de pagamento.");
    const [approved] = await tx
      .select()
      .from(paymentEvents)
      .where(and(eq(paymentEvents.orderId, id), eq(paymentEvents.status, "approved")))
      .limit(1);
    if (!approved) return fail("Não há pagamento aprovado registrado para este pedido.");
    await tx
      .update(orders)
      .set({
        status: "paid",
        paidAt: new Date(),
        providerPaymentId: approved.providerPaymentId,
        needsReview: false,
        adminNotes: appendNote(order.adminNotes, `Pagamento ${approved.providerPaymentId} confirmado manualmente por ${admin.email}.`),
      })
      .where(eq(orders.id, id));
    return ok("Pagamento confirmado e pedido marcado como pago.");
  });
  if (result.status === "success") {
    await audit(admin, "order.payment.confirm_manual", "order", id);
    revalidateOrder(id);
  }
  return result;
}

export async function updateOrderDetails(orderId: string, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireAdmin();
  const id = orderIdSchema.parse(orderId);
  const tracking = field(fd, "trackingCode").trim();
  const notes = field(fd, "adminNotes").replace(/\r\n/g, "\n").trim();
  if (tracking && !/^[A-Za-z0-9 ._/-]{4,60}$/.test(tracking)) {
    return fail("Revise os campos destacados.", { trackingCode: "Use 4 a 60 letras, números ou hífens." });
  }
  if (notes.length > 5000) return fail("Revise os campos destacados.", { adminNotes: "Máximo de 5.000 caracteres." });
  const db = await getDb();
  const rows = await db
    .update(orders)
    .set({ trackingCode: tracking || null, adminNotes: notes || null, ...(checkbox(fd, "resolveReview") ? { needsReview: false } : {}) })
    .where(eq(orders.id, id))
    .returning({ id: orders.id });
  if (rows.length === 0) return fail("Pedido não encontrado.");
  await audit(admin, checkbox(fd, "resolveReview") ? "order.review.resolve" : "order.update", "order", id);
  revalidateOrder(id);
  return ok("Pedido atualizado.");
}

/**
 * SEC-12 — LGPD: replaces the customer's personal data on a finished order with placeholders
 * (name, e-mail, phone, CPF, street address and CEP). Items, totals, payment records, city and
 * UF are kept for accounting. The public order link stops working. Owner only, audited.
 * Legal retention duties still apply (LGPD art. 16): check them before anonymizing.
 */
export async function anonymizeOrder(orderId: string, _prev: AdminFormState, fd: FormData): Promise<AdminFormState> {
  const admin = await requireOwner();
  const id = orderIdSchema.parse(orderId);
  if (!checkbox(fd, "confirmAnonymize")) return fail("Marque a confirmação.", { confirmAnonymize: "Obrigatório." });

  const db = await getDb();
  const result = await db.transaction(async (tx): Promise<AdminFormState> => {
    const [order] = await tx
      .select({ status: orders.status, anonymizedAt: orders.anonymizedAt, adminNotes: orders.adminNotes })
      .from(orders)
      .where(eq(orders.id, id))
      .for("update");
    if (!order) return fail("Pedido não encontrado.");
    if (order.anonymizedAt) return fail("Os dados deste pedido já foram anonimizados.");
    if (!ANONYMIZABLE_STATUSES.includes(order.status)) {
      return fail("Só é possível anonimizar pedidos finalizados: entregues, cancelados, expirados ou estornados.");
    }
    const now = new Date();
    await tx
      .update(orders)
      .set({
        customerName: "Cliente anonimizado",
        customerEmail: "anonimizado@anonimizado.invalid",
        customerPhone: "00000000000",
        customerCpf: "00000000000",
        shipCep: "00000000",
        shipStreet: "Anonimizado",
        shipNumber: "0",
        shipComplement: null,
        shipDistrict: "Anonimizado",
        // The old link (and anything cached with it) can no longer open the order.
        accessTokenHash: sha256(randomToken(32)),
        anonymizedAt: now,
        adminNotes: appendNote(
          order.adminNotes,
          "Dados pessoais do cliente anonimizados (LGPD). Revise as notas acima e apague dados pessoais digitados nelas, se houver.",
          now,
        ),
      })
      .where(eq(orders.id, id));
    return ok("Dados pessoais anonimizados. Itens e valores foram mantidos.");
  });
  if (result.status === "success") {
    await audit(admin, "order.anonymize", "order", id);
    revalidateOrder(id);
  }
  return result;
}
