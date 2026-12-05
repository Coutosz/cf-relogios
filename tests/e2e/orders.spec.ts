import { ADMIN_STATUS, adminOrderPage, adminVariantStock } from "./pages/admin";
import { checkoutPage, checkoutToFakePayment, choosePaymentAndReview, fillAddress, fillContact } from "./pages/checkout";
import { storeLayout } from "./pages/layout";
import { fakePaymentPage, orderPage } from "./pages/orders";
import { addToCart } from "./pages/product";
import { brl, SEED, SHIPPING } from "./support/data";
import { customer, expect, openAdmin, test } from "./support/test";

/*
 * Each test owns the stock of the products it buys (no other spec places orders for them):
 * Âmbar → approval, Linha (couro) → rejection, Marfim → pending limit, Ensaio 2 → coupons.
 */

test.describe("pedido e pagamento (dublê de testes)", () => {
  test("PIX aprovado: pedido pago, estoque baixado, notificação duplicada ignorada, link protegido", async ({
    page,
    browser,
    clientIp,
  }) => {
    const admin = await openAdmin(browser, clientIp);
    const stockBefore = await adminVariantStock(admin.page, SEED.ambar.name, "Padrão");
    expect(stockBefore).toBe(SEED.ambar.stock);

    await addToCart(page, "ambar");
    const expectedTotal = brl(170_100 + SHIPPING.SP); // R$ 1.890,00 − 10% PIX + frete SP
    const order = await checkoutToFakePayment(page, customer("aprovado"), "pix");
    expect(order.shownTotal).toBe(expectedTotal);
    await expect(fakePaymentPage(page).total).toHaveText(expectedTotal);

    // Stock is reserved when the order is created.
    expect(await adminVariantStock(admin.page, SEED.ambar.name, "Padrão")).toBe(stockBefore - 1);

    // A second, stale tab of the payment page simulates a duplicated provider notification.
    const stale = await page.context().newPage();
    await stale.goto(page.url());

    await fakePaymentPage(page).approve.click();
    await page.waitForURL(`**${order.orderUrl}`);
    const customerView = orderPage(page);
    await expect(customerView.status("paid")).toBeVisible();
    // The cart was emptied once the order existed (the payment simulator has no store header).
    await expect(storeLayout(page).cartButton).toHaveAccessibleName("Abrir sacola");
    await expect(customerView.total).toHaveText(expectedTotal);
    await expect(customerView.row("Desconto PIX")).toHaveText(`− ${brl(18_900)}`);

    await fakePaymentPage(stale).approve.click();
    await stale.waitForURL(/\/pedido\//);
    await expect(orderPage(stale).status("paid")).toBeVisible();

    // Applied exactly once: one event, stock decremented once.
    const adminOrder = adminOrderPage(admin.page);
    await adminOrder.goto(order.orderId);
    await expect(adminOrder.status(ADMIN_STATUS.paid)).toBeVisible();
    await expect(adminOrder.paymentEvents).toHaveCount(1);
    expect(await adminVariantStock(admin.page, SEED.ambar.name, "Padrão")).toBe(stockBefore - 1);

    // Access control of the order page: the token is required and must match.
    const wrongToken = `/pedido/${order.orderId}?t=${"x".repeat(43)}`;
    for (const url of [wrongToken, `/pedido/${order.orderId}`, `/pedido/00000000-0000-4000-8000-000000000000?t=${order.token}`]) {
      await page.goto(url);
      await expect(orderPage(page).notFoundTitle, url).toBeVisible();
      await expect(page.getByRole("main")).not.toContainText(expectedTotal);
    }
    const fake = await page.goto(`/pagamento-teste/${order.orderId}?t=${"y".repeat(43)}`);
    expect(fake?.status()).toBe(404);

    await stale.close();
    await admin.close();
  });

  test("pagamento recusado cancela o pedido e devolve o estoque", async ({ page, browser, clientIp }) => {
    const admin = await openAdmin(browser, clientIp);
    const variant = SEED.linha.variants.couro;
    const before = await adminVariantStock(admin.page, SEED.linha.name, variant);

    await addToCart(page, "linha", variant);
    const order = await checkoutToFakePayment(page, customer("recusado"), "card");
    expect(order.shownTotal).toBe(brl(89_000 + SHIPPING.SP));
    expect(await adminVariantStock(admin.page, SEED.linha.name, variant)).toBe(before - 1);

    await fakePaymentPage(page).reject.click();
    await page.waitForURL(`**${order.orderUrl}`);
    await expect(orderPage(page).status("cancelled")).toBeVisible();
    await expect(orderPage(page).payButton).toHaveCount(0);

    expect(await adminVariantStock(admin.page, SEED.linha.name, variant)).toBe(before);
    const adminOrder = adminOrderPage(admin.page);
    await adminOrder.goto(order.orderId);
    await expect(adminOrder.status(ADMIN_STATUS.cancelled)).toBeVisible();
    await admin.close();
  });

  test("no máximo 2 pedidos aguardando pagamento por e-mail ou CPF", async ({ page }) => {
    const buyer = customer("pendentes");

    await addToCart(page, "marfim");
    await checkoutToFakePayment(page, buyer, "pix");
    await fakePaymentPage(page).keepPending.click();
    await expect(orderPage(page).status("pending_payment")).toBeVisible();

    await addToCart(page, "marfim");
    await checkoutToFakePayment(page, buyer, "pix");

    // Third order, same CPF but another e-mail: refused, nothing is created.
    await addToCart(page, "marfim");
    const c = checkoutPage(page);
    await c.goto();
    await fillContact(page, { ...buyer, email: `outro.${buyer.email}` });
    await fillAddress(page);
    await choosePaymentAndReview(page, "pix");
    await c.submit.click();
    await expect(c.alert.filter({ hasText: /aguardando pagamento/i })).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);

    // Another customer is not affected.
    await c.goto();
    await fillContact(page, customer("pendentes-outro"));
    await fillAddress(page);
    await choosePaymentAndReview(page, "pix");
    await c.submit.click();
    await page.waitForURL(/\/pagamento-teste\//);
  });

  test("cupom no pedido: recalculado no servidor e gravado no pedido", async ({ page }) => {
    // Card + QA5: R$ 650,00 − 5% + frete.
    await addToCart(page, "ensaio-2");
    await page.goto("/carrinho");
    const main = page.getByRole("main");
    await main.getByLabel("Cupom de desconto").fill("QA5");
    await main.getByRole("button", { name: "Aplicar" }).click();
    const card = await checkoutToFakePayment(page, customer("cupom-cartao"), "card");
    expect(card.shownTotal).toBe(brl(65_000 - 3_250 + SHIPPING.SP));
    await fakePaymentPage(page).approve.click();
    await page.waitForURL(`**${card.orderUrl}`);
    await expect(orderPage(page).row("Cupom QA5")).toHaveText(`− ${brl(3_250)}`);
    await expect(orderPage(page).total).toHaveText(card.shownTotal);

    // PIX + QA20: the coupon (R$ 130,00) beats the PIX (R$ 65,00) — never both.
    await addToCart(page, "ensaio-2");
    await page.goto("/carrinho");
    await main.getByLabel("Cupom de desconto").fill("QA20");
    await main.getByRole("button", { name: "Aplicar" }).click();
    const pix = await checkoutToFakePayment(page, customer("cupom-pix"), "pix");
    expect(pix.shownTotal).toBe(brl(65_000 - 13_000 + SHIPPING.SP));
    await fakePaymentPage(page).approve.click();
    await page.waitForURL(`**${pix.orderUrl}`);
    await expect(orderPage(page).row("Cupom QA20")).toHaveText(`− ${brl(13_000)}`);
    await expect(orderPage(page).row("Desconto PIX")).toHaveCount(0);
    await expect(orderPage(page).total).toHaveText(pix.shownTotal);
  });
});
