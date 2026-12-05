import { cartDrawer } from "./pages/cart";
import { checkoutPage, choosePaymentAndReview, fillAddress, fillContact } from "./pages/checkout";
import { choose } from "./pages/controls";
import { addToCart } from "./pages/product";
import { brl, CEP, moneyRe, SHIPPING } from "./support/data";
import { customer, expect, test } from "./support/test";

test.describe("checkout — validação e resumo", () => {
  test("sacola vazia não abre o formulário", async ({ page }) => {
    const c = checkoutPage(page);
    await c.goto();
    await expect(c.name).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("link", { name: "Ver relógios" })).toBeVisible();
  });

  test("contato: nome, e-mail, celular e CPF inválidos são barrados", async ({ page }) => {
    await addToCart(page, "ensaio-2");
    const c = checkoutPage(page);
    await c.goto();
    await c.continueButton.click();
    for (const label of ["Nome completo", "E-mail", "Celular com DDD", "CPF"]) {
      expect(await c.errorOf(label), label).not.toBe("");
    }

    await c.name.fill("Ana");
    await c.email.fill("ana@");
    await c.phone.fill("(11) 1234");
    await c.cpf.fill("111.111.111-11");
    await c.continueButton.click();
    for (const label of ["Nome completo", "E-mail", "Celular com DDD", "CPF"]) {
      expect(await c.errorOf(label), label).not.toBe("");
    }
    await expect(c.name).toBeFocused();
    await expect(c.cep).toHaveCount(0);

    // A CPF with a wrong check digit is still refused.
    const buyer = customer("validacao");
    const wrongDigit = buyer.cpf.slice(0, -1) + String((Number(buyer.cpf.slice(-1)) + 1) % 10);
    await c.cpf.fill(wrongDigit);
    await c.cpf.blur();
    expect(await c.errorOf("CPF")).not.toBe("");

    // Masks: phone and CPF are formatted while typing.
    await c.phone.fill("11987654321");
    await expect(c.phone).toHaveValue("(11) 98765-4321");
    await c.cpf.fill(buyer.cpf.replace(/\D/g, ""));
    await expect(c.cpf).toHaveValue(buyer.cpf);

    await fillContact(page, buyer);
  });

  test("entrega: CEP inválido, região sem entrega e UF diferente do CEP", async ({ page }) => {
    await addToCart(page, "ensaio-2");
    const c = checkoutPage(page);
    await c.goto();
    await fillContact(page, customer("entrega"));

    await c.cep.fill("123");
    await c.continueButton.click();
    expect(await c.errorOf("CEP")).not.toBe("");

    // UF that does not match the CEP: the server refuses the order and points at the UF field.
    await fillAddress(page, { ...CEP.sp, uf: "RJ" });
    await choosePaymentAndReview(page, "pix");
    await c.submit.click();
    await expect(c.uf).toBeVisible();
    expect(await c.errorOf("UF")).not.toBe("");
    await expect(page).toHaveURL(/\/checkout$/);
  });

  test("autopreenchimento do endereço pelo CEP (ViaCEP)", async ({ page }) => {
    await addToCart(page, "ensaio-2");
    const c = checkoutPage(page);
    await c.goto();
    await fillContact(page, customer("viacep"));
    await c.cep.fill(CEP.sp.cep);
    await expect(c.cepLookupBusy).toHaveCount(0, { timeout: 15_000 });
    const street = await c.street.inputValue();
    test.skip(street === "", "ViaCEP indisponível (sem rede): o autopreenchimento não pôde ser verificado.");
    expect(street).toContain("Paulista");
    await expect(c.city).toHaveValue("São Paulo");
    await expect(c.uf).toHaveValue("SP");
    await expect(c.number).toBeFocused();
  });

  test("troca de forma de pagamento atualiza o total; resumo bate com a sacola", async ({ page }) => {
    await addToCart(page, "linha");
    await cartDrawer(page).increase("Linha").click();
    await expect(cartDrawer(page).quantity("Linha")).toHaveText("2");
    const c = checkoutPage(page);
    await c.goto();
    await fillContact(page, customer("metodo"));
    await fillAddress(page, CEP.sp);

    const subtotal = 2 * 89_000;
    await expect(c.summaryRow("Subtotal")).toHaveText(brl(subtotal));
    await expect(c.summaryRow("Frete")).toHaveText(brl(SHIPPING.SP));

    await choose(c.pix);
    await expect(c.totalLabel).toHaveText("Total no PIX");
    await expect(c.total).toHaveText(brl(subtotal - 17_800 + SHIPPING.SP));
    await expect(c.summaryRow("Desconto PIX")).toHaveText(`− ${brl(17_800)}`);

    await choose(c.card);
    await expect(c.totalLabel).toHaveText("Total no cartão");
    await expect(c.total).toHaveText(brl(subtotal + SHIPPING.SP));
    await expect(c.aside.getByText("Desconto PIX")).toHaveCount(0);

    // Each option shows its own total.
    await expect(c.pix).toHaveAccessibleName(moneyRe(subtotal - 17_800 + SHIPPING.SP));
    await expect(c.card).toHaveAccessibleName(moneyRe(subtotal + SHIPPING.SP));
  });

  test("termos precisam ser aceitos para confirmar", async ({ page }) => {
    await addToCart(page, "ensaio-2");
    const c = checkoutPage(page);
    await c.goto();
    await fillContact(page, customer("termos"));
    await fillAddress(page);
    await choose(c.pix);
    await c.continueButton.click();
    await expect(c.submit).toBeEnabled();
    await c.submit.click();
    await expect(c.terms).toHaveAttribute("aria-invalid", "true");
    await expect(page).toHaveURL(/\/checkout$/);
  });
});
