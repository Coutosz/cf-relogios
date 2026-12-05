import type { Locator, Page } from "@playwright/test";

/**
 * Cart contents + summary, shared by the drawer (dialog "Sacola") and the /carrinho page.
 * Summary values are `<dt>label</dt><dd>value</dd>` pairs; the labels are kept here only.
 */
function cartView(page: Page, scope: Locator) {
  const items = scope.getByRole("region", { name: "Itens da sacola" });
  const summary = scope.getByRole("region", { name: "Resumo" });
  const value = (label: string) =>
    summary.locator(`xpath=.//dt[starts-with(normalize-space(.), "${label}")]/following-sibling::dd[1]`).first();
  return {
    items,
    summary,
    lines: items.getByRole("listitem"),
    line: (name: string) => items.getByRole("listitem").filter({ has: page.getByRole("link", { name, exact: true }) }),
    remove: (name: string) => items.getByRole("button", { name: `Remover ${name} da sacola` }),
    quantity: (name: string) => items.getByRole("group", { name: `Quantidade de ${name}` }).getByRole("status"),
    increase: (name: string) => items.getByRole("group", { name: `Quantidade de ${name}` }).getByRole("button", { name: "Aumentar quantidade" }),
    decrease: (name: string) => items.getByRole("group", { name: `Quantidade de ${name}` }).getByRole("button", { name: "Diminuir quantidade" }),
    couponInput: summary.getByLabel("Cupom de desconto"),
    applyCoupon: summary.getByRole("button", { name: "Aplicar" }),
    removeCoupon: summary.getByRole("button", { name: "Remover" }),
    cepInput: summary.getByLabel("Calcular frete"),
    calculateShipping: summary.getByRole("button", { name: "Calcular" }),
    subtotal: value("Subtotal"),
    shipping: value("Frete"),
    couponDiscount: value("Cupom"),
    pixTotal: value("Total no PIX"),
    cardTotal: value("Total no cartão"),
    /** The summary is busy while a server quote is in flight. */
    settled: summary.locator('[aria-busy="false"]'),
    checkoutLink: scope.getByRole("link", { name: "Finalizar compra" }),
    emptyCartLink: scope.getByRole("link", { name: "Ver relógios" }),
  };
}

export function cartDrawer(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Sacola" });
  return { dialog, close: dialog.getByRole("button", { name: "Fechar sacola" }), ...cartView(page, dialog) };
}

export function cartPage(page: Page) {
  return { goto: () => page.goto("/carrinho"), ...cartView(page, page.getByRole("main")) };
}
