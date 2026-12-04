import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/server/db/client";
import { orders, paymentEvents, type OrderStatus } from "@/server/db/schema";
import { appendNote, formatOrderNumber, UUID_RE } from "@/server/orders/format";
import { releaseOrderStock, reserveOrderStock, type Tx } from "@/server/orders/stock";
import { checkPaymentMatchesOrder, mapProviderStatus, MISMATCH_LABELS } from "./status";
import type { ProviderName, ProviderPayment } from "./types";

export type PaymentUpdateResult =
  | { outcome: "ignored"; reason: "unknown_status" | "unknown_order" | "provider_mismatch" }
  | { outcome: "duplicate"; orderId: string }
  | { outcome: "applied"; orderId: string; status: OrderStatus; flagged: boolean };

const PAID_STATES: OrderStatus[] = ["paid", "preparing", "shipped", "delivered"];

type OrderRow = typeof orders.$inferSelect;

/**
 * The single entry point that changes an order because of a payment — used by the
 * Mercado Pago webhook (after the payment was re-fetched from the API) and by the local
 * fake provider. Idempotent: each (provider, payment id, status) is applied once, enforced
 * by the `payment_events_dedupe` unique index inside the same transaction as the order
 * change (a failed transaction leaves no event behind, so the provider's retry is processed).
 */
export async function applyPaymentUpdate(provider: ProviderName, payment: ProviderPayment): Promise<PaymentUpdateResult> {
  const outcome = mapProviderStatus(payment.status);
  if (!outcome) return { outcome: "ignored", reason: "unknown_status" };
  const orderId = payment.externalReference;
  if (!orderId || !UUID_RE.test(orderId)) return { outcome: "ignored", reason: "unknown_order" };

  const db = await getDb();
  return db.transaction(async (tx): Promise<PaymentUpdateResult> => {
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    if (!order) return { outcome: "ignored", reason: "unknown_order" };
    if (order.paymentProvider !== provider) return { outcome: "ignored", reason: "provider_mismatch" };

    const inserted = await tx
      .insert(paymentEvents)
      .values({
        orderId,
        provider,
        providerPaymentId: payment.id,
        status: payment.status,
        statusDetail: payment.statusDetail?.slice(0, 120) ?? null,
        amountCents: payment.amountCents,
        paymentType: [payment.paymentTypeId, payment.paymentMethodId].filter(Boolean).join("/").slice(0, 60) || null,
      })
      .onConflictDoNothing()
      .returning({ id: paymentEvents.id });
    if (inserted.length === 0) return { outcome: "duplicate", orderId };

    const ctx = new OrderChange(tx, order);
    switch (outcome) {
      case "approved":
        await onApproved(ctx, payment);
        break;
      case "pending":
        if (order.status === "pending_payment" && !order.providerPaymentId) ctx.set({ providerPaymentId: payment.id });
        break;
      case "failed":
        await onFailed(ctx, payment);
        break;
      case "refunded":
        await onRefunded(ctx, payment);
        break;
      case "disputed":
        ctx.flag(`Pagamento ${payment.id} em disputa/mediação no provedor. Acompanhe pelo painel do Mercado Pago.`);
        break;
    }
    return ctx.commit();
  });
}

/** Collects the changes to an order and writes them once. */
class OrderChange {
  private patch: Partial<typeof orders.$inferInsert> = {};
  private flagged = false;

  constructor(
    readonly tx: Tx,
    readonly order: OrderRow,
  ) {}

  get status(): OrderStatus {
    return (this.patch.status as OrderStatus | undefined) ?? this.order.status;
  }

  set(values: Partial<typeof orders.$inferInsert>) {
    Object.assign(this.patch, values);
  }

  flag(note: string) {
    this.flagged = true;
    this.patch.needsReview = true;
    this.patch.adminNotes = appendNote(this.patch.adminNotes ?? this.order.adminNotes, note);
  }

  async commit(): Promise<PaymentUpdateResult> {
    if (Object.keys(this.patch).length > 0) {
      await this.tx.update(orders).set(this.patch).where(eq(orders.id, this.order.id));
    }
    return { outcome: "applied", orderId: this.order.id, status: this.status, flagged: this.flagged };
  }
}

async function onApproved(ctx: OrderChange, payment: ProviderPayment) {
  const { order } = ctx;
  const mismatches = checkPaymentMatchesOrder(payment, order);
  if (mismatches.length > 0) {
    const what = mismatches.map((m) => MISMATCH_LABELS[m]).join(", ");
    ctx.flag(
      `Pagamento ${payment.id} aprovado com divergência (${what}): ${payment.amountCents ?? "?"} centavos via ` +
        `${payment.paymentMethodId ?? "?"}/${payment.paymentTypeId ?? "?"}. O pedido NÃO foi confirmado automaticamente — ` +
        `verifique no provedor e estorne ou confirme manualmente.`,
    );
    return;
  }

  const paid = { status: "paid" as const, paidAt: new Date(), providerPaymentId: payment.id };
  switch (order.status) {
    case "pending_payment": {
      // Pending orders keep their stock; reserve again only if something released it.
      if (order.stockReleased && !(await reserveOrderStock(ctx.tx, order.id))) {
        ctx.set(paid);
        ctx.flag(`Pagamento ${payment.id} aprovado, mas não há estoque para todos os itens. Combine com o cliente (troca ou estorno).`);
        return;
      }
      ctx.set(paid);
      return;
    }
    case "expired":
    case "cancelled": {
      // Late payment: never lose a paid order. Re-reserve the stock when possible.
      const reserved = order.stockReleased ? await reserveOrderStock(ctx.tx, order.id) : true;
      ctx.set(paid);
      if (order.anonymizedAt) {
        ctx.flag(
          `Os dados pessoais deste pedido foram anonimizados: não há endereço para entrega. ` +
            `Contate o comprador pelo Mercado Pago ou estorne o pagamento ${payment.id}.`,
        );
      }
      if (reserved) {
        ctx.flag(
          `Pagamento ${payment.id} aprovado depois de o pedido ficar "${order.status === "expired" ? "expirado" : "cancelado"}". ` +
            `O estoque foi reservado novamente e o pedido foi marcado como pago.`,
        );
      } else {
        ctx.flag(
          `Pagamento ${payment.id} aprovado depois de o pedido ficar "${order.status === "expired" ? "expirado" : "cancelado"}" ` +
            `e NÃO há estoque suficiente para reservar os itens novamente. Combine com o cliente (troca, prazo ou estorno).`,
        );
      }
      return;
    }
    case "refunded":
      ctx.flag(`Pagamento ${payment.id} aprovado para um pedido já estornado. Verifique no provedor.`);
      return;
    default:
      if (PAID_STATES.includes(order.status) && order.providerPaymentId && order.providerPaymentId !== payment.id) {
        ctx.flag(
          `Segundo pagamento aprovado (${payment.id}) para o pedido ${formatOrderNumber(order.number)}, que já estava pago ` +
            `(${order.providerPaymentId}). Possível cobrança em duplicidade — estorne um deles no provedor.`,
        );
      }
  }
}

async function onFailed(ctx: OrderChange, payment: ProviderPayment) {
  const { order } = ctx;
  if (order.status !== "pending_payment") return; // a failed attempt does not undo a paid order
  if (order.providerPaymentId && order.providerPaymentId !== payment.id) return; // older attempt
  ctx.set({
    status: "cancelled",
    providerPaymentId: payment.id,
    adminNotes: appendNote(order.adminNotes, `Pagamento ${payment.id} ${payment.status} (${payment.statusDetail ?? "sem detalhe"}). Pedido cancelado e estoque liberado.`),
  });
  await releaseOrderStock(ctx.tx, order.id);
}

async function onRefunded(ctx: OrderChange, payment: ProviderPayment) {
  const { order } = ctx;
  const samePayment = !order.providerPaymentId || order.providerPaymentId === payment.id;
  if (!PAID_STATES.includes(order.status) || !samePayment) {
    ctx.flag(`Estorno/contestação (${payment.status}) do pagamento ${payment.id} recebido para pedido em "${order.status}". Verifique.`);
    return;
  }
  ctx.set({ status: "refunded" });
  // Items that never left the store go back to stock; shipped ones need a manual decision.
  if (order.status === "paid" || order.status === "preparing") await releaseOrderStock(ctx.tx, order.id);
  ctx.flag(
    `Pagamento ${payment.id} ${payment.status === "charged_back" ? "contestado (chargeback)" : "estornado"} no provedor. ` +
      (order.status === "paid" || order.status === "preparing"
        ? "Os itens voltaram ao estoque."
        : "O pedido já havia sido enviado: confira a devolução e ajuste o estoque manualmente."),
  );
}
