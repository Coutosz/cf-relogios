import type { Page } from "@playwright/test";

/** Local payment test double: /pagamento-teste/[orderId]?t=… (PAYMENT_PROVIDER=fake only). */
export function fakePaymentPage(page: Page) {
  return {
    approve: page.getByRole("button", { name: "Aprovar pagamento" }),
    reject: page.getByRole("button", { name: "Recusar pagamento" }),
    keepPending: page.getByRole("button", { name: "Manter pendente" }),
    /** "Total" value of the summary list. */
    total: page.locator('xpath=//dt[normalize-space(.)="Total"]/following-sibling::dd[1]'),
    backToOrder: page.getByRole("link", { name: "Voltar ao pedido" }),
  };
}

/**
 * Customer order page /pedido/[id]?t=…. The status is read from a fixed vocabulary of labels
 * (one per order status); keep it in sync with src/app/(store)/pedido/[id]/page.tsx.
 */
export const ORDER_STATUS_LABEL = {
  pending_payment: "Aguardando pagamento",
  paid: "Pagamento confirmado",
  cancelled: "Cancelado",
  expired: "Expirado",
} as const;

export function orderPage(page: Page) {
  const main = page.getByRole("main");
  return {
    goto: (url: string) => page.goto(url),
    title: main.getByRole("heading", { level: 1 }),
    status: (status: keyof typeof ORDER_STATUS_LABEL) => main.getByText(ORDER_STATUS_LABEL[status], { exact: true }).first(),
    /** Shown for unknown ids and wrong tokens alike. */
    notFoundTitle: main.getByRole("heading", { level: 1, name: "Pedido não encontrado" }),
    payButton: main.getByRole("link", { name: /^Pagar com/ }),
    total: main.locator('xpath=.//span[starts-with(normalize-space(.), "Total no")]/following-sibling::span[1]'),
    row: (label: string) => main.locator(`xpath=.//dt[starts-with(normalize-space(.), "${label}")]/following-sibling::dd[1]`).first(),
  };
}
