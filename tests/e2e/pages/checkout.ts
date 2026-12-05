import { expect, type Page } from "@playwright/test";
import { CEP } from "../support/data";
import type { Buyer } from "../support/test";
import { choose } from "./controls";

export type Address = { cep: string; street: string; district: string; city: string; uf: string };

/** /checkout: 4 steps (contato, entrega, pagamento, revisão) + order summary aside. */
export function checkoutPage(page: Page) {
  const main = page.getByRole("main");
  const aside = main.getByRole("complementary", { name: "Resumo do pedido" });
  const field = (label: string) => main.getByLabel(label, { exact: true });
  return {
    goto: () => page.goto("/checkout"),
    name: field("Nome completo"),
    email: field("E-mail"),
    phone: field("Celular com DDD"),
    cpf: field("CPF"),
    cep: field("CEP"),
    street: field("Endereço"),
    number: field("Número"),
    complement: main.getByLabel(/^Complemento/),
    district: field("Bairro"),
    city: field("Cidade"),
    uf: field("UF"),
    // role=status takes no name from its content: filter by the (screen-reader) text instead.
    cepLookupBusy: main.getByRole("status").filter({ hasText: "Buscando endereço" }),
    continueButton: main.getByRole("button", { name: "Continuar" }),
    editStep: (title: string) => main.getByRole("button", { name: `Editar ${title}` }),
    pix: main.getByRole("radio", { name: /^PIX/ }),
    card: main.getByRole("radio", { name: /^Cartão de crédito/ }),
    terms: main.getByRole("checkbox", { name: /Termos de Uso/ }),
    submit: main.getByRole("button", { name: /^(Confirmar e pagar|Criando seu pedido|Indo para o pagamento)/ }),
    aside,
    /** Order total in the summary (label "Total no PIX" / "Total no cartão"). */
    total: aside.locator('xpath=.//span[starts-with(normalize-space(.), "Total no")]/following-sibling::span[1]'),
    totalLabel: aside.locator('xpath=.//span[starts-with(normalize-space(.), "Total no")]'),
    summaryRow: (label: string) => aside.locator(`xpath=.//dt[starts-with(normalize-space(.), "${label}")]/following-sibling::dd[1]`).first(),
    summaryBusy: aside.locator('[aria-busy="true"]'),
    alert: main.getByRole("alert"),
    /** Inline error of a field (linked through aria-describedby). */
    errorOf: async (label: string) => {
      const input = main.getByLabel(label, { exact: true });
      await expect(input).toHaveAttribute("aria-invalid", "true");
      const ids = (await input.getAttribute("aria-describedby"))?.split(" ") ?? [];
      const errId = ids.find((id) => id.endsWith("-err"));
      return errId ? (await page.locator(`[id="${errId}"]`).innerText()).trim() : "";
    },
  };
}

/** Step 1 (Contato). */
export async function fillContact(page: Page, buyer: Buyer) {
  const c = checkoutPage(page);
  await c.name.fill(buyer.name);
  await c.email.fill(buyer.email);
  await c.phone.fill(buyer.phone);
  await c.cpf.fill(buyer.cpf);
  await c.continueButton.click();
  await expect(c.cep).toBeVisible();
}

/**
 * Step 2 (Entrega). The CEP starts the ViaCEP autofill (server side, needs the network); whatever
 * it returns, the address is typed afterwards, so the flow does not depend on the network.
 */
export async function fillAddress(page: Page, address: Address = CEP.sp) {
  const c = checkoutPage(page);
  await c.cep.fill(address.cep);
  await expect(c.cepLookupBusy).toHaveCount(0, { timeout: 15_000 });
  await c.street.fill(address.street);
  await c.number.fill("1000");
  await c.district.fill(address.district);
  await c.city.fill(address.city);
  await c.uf.selectOption(address.uf);
  await c.continueButton.click();
  await expect(c.pix.or(c.card).first()).toBeVisible();
}

/** Step 3 (Pagamento) and step 4 (Revisão), up to the enabled submit button. */
export async function choosePaymentAndReview(page: Page, method: "pix" | "card") {
  const c = checkoutPage(page);
  const option = method === "pix" ? c.pix : c.card;
  await choose(option);
  await c.continueButton.click();
  await c.terms.check();
  await expect(c.submit).toBeEnabled();
  await expect(c.summaryBusy).toHaveCount(0);
}

/** Full checkout from a filled cart to the fake payment page. */
export async function checkoutToFakePayment(page: Page, buyer: Buyer, method: "pix" | "card", address: Address = CEP.sp) {
  const c = checkoutPage(page);
  await c.goto();
  await fillContact(page, buyer);
  await fillAddress(page, address);
  await choosePaymentAndReview(page, method);
  // Same spacing as brl(): Intl writes "R$ …".
  const shownTotal = (await c.total.innerText()).replace(/ /g, " ").trim();
  await c.submit.click();
  await page.waitForURL(/\/pagamento-teste\/[0-9a-f-]{36}\?t=/);
  const url = new URL(page.url());
  const orderId = url.pathname.split("/").pop()!;
  const token = url.searchParams.get("t")!;
  return { orderId, token, shownTotal, orderUrl: `/pedido/${orderId}?t=${encodeURIComponent(token)}` };
}
