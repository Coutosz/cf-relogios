/**
 * Order status transitions an admin may apply by hand (validated on the server).
 * Payment-driven changes (paid, cancelled by the provider, refunds reported by the
 * provider) happen in `applyPaymentUpdate`, not here.
 */
import type { OrderStatus } from "@/server/db/schema";

export const ADMIN_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ["cancelled"],
  paid: ["preparing", "refunded"],
  preparing: ["shipped", "refunded"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
  expired: [],
  refunded: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ADMIN_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Transitions reserved to the store owner (money or stock is given back). */
export const OWNER_ONLY_TARGETS: OrderStatus[] = ["cancelled", "refunded"];

/**
 * Final states: nothing else happens to the order by hand, so the customer's personal data may
 * be anonymized on request (SEC-12). Items and totals are kept for accounting.
 */
export const ANONYMIZABLE_STATUSES: OrderStatus[] = ["delivered", "cancelled", "expired", "refunded"];

/** Targets that give the items back to stock (exactly once, via `releaseOrderStock`). */
export const RELEASES_STOCK: OrderStatus[] = ["cancelled", "refunded"];

export const TRANSITION_LABEL: Partial<Record<OrderStatus, string>> = {
  preparing: "Marcar em preparação",
  shipped: "Marcar como enviado",
  delivered: "Marcar como entregue",
  cancelled: "Cancelar pedido",
  refunded: "Marcar como estornado",
};
