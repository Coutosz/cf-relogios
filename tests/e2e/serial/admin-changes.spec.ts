import sharp from "sharp";
import { adminForm, openAdminProduct } from "../pages/admin";
import { catalogPage } from "../pages/catalog";
import { checkoutPage, choosePaymentAndReview, fillAddress, fillContact } from "../pages/checkout";
import { addToCart, productPage } from "../pages/product";
import { brl, SHIPPING } from "../support/data";
import { customer, expect, openAdmin, test } from "../support/test";

/*
 * Project "serial": runs after every other project, one test at a time, because these tests
 * change store-wide state (PIX rules, prices, photos). Each test restores what it changed.
 */
test.describe.configure({ mode: "serial" });

test.describe("painel → loja", () => {
  test("alterar o desconto PIX e desligá-lo reflete na loja", async ({ page, browser, clientIp }) => {
    const { page: admin, close } = await openAdmin(browser, clientIp);
    const settings = () => adminForm(admin, "Configurações comerciais");
    const save = async () => {
      await settings().submit("Salvar configurações").click();
      await expect(settings().message).toContainText(/salvas/i);
    };
    const product = productPage(page);

    try {
      await admin.goto("/admin/configuracoes");
      await settings().field("Desconto PIX (%)").fill("15");
      await save();
      await product.goto("linha");
      await expect(product.price(brl(75_650))).toBeVisible(); // R$ 890,00 − 15%
      await expect(product.price(brl(13_350))).toBeVisible();

      await settings().checkbox("Oferecer desconto no PIX").uncheck();
      await save();
      await product.goto("linha");
      await expect(product.price(brl(89_000))).toBeVisible();
      await expect(product.purchase).not.toContainText(brl(75_650));
      await expect(product.purchase).not.toContainText(brl(80_100));

      // Checkout without PIX: only the card option is offered.
      await addToCart(page, "linha");
      const c = checkoutPage(page);
      await c.goto();
      await fillContact(page, customer("sem-pix"));
      await fillAddress(page);
      await expect(c.card).toBeVisible();
      await expect(c.pix).toHaveCount(0);
    } finally {
      await admin.goto("/admin/configuracoes");
      await settings().checkbox("Oferecer desconto no PIX").check();
      await settings().field("Desconto PIX (%)").fill("10");
      await save();
      await close();
    }
    await product.goto("linha");
    await expect(product.price(brl(80_100))).toBeVisible();
  });

  test("editar o preço no painel reflete no produto e no catálogo", async ({ page, browser, clientIp }) => {
    const { page: admin, close } = await openAdmin(browser, clientIp);
    await openAdminProduct(admin, "Ensaio 4");
    const form = adminForm(admin, "Dados do produto");
    await form.field("Preço (R$)").fill("812,00");
    await form.submit("Salvar produto").click();
    await expect(form.message).toContainText(/salvo/i);

    const product = productPage(page);
    await product.goto("ensaio-4");
    await expect(product.price(brl(81_200))).toBeVisible();
    await expect(product.price(brl(73_080))).toBeVisible(); // PIX: 812,00 − 81,20
    await catalogPage(page).goto("?q=Ensaio%204");
    await expect(catalogPage(page).card("Ensaio 4")).toContainText(brl(73_080));
    await close();
  });

  test("preço alterado durante o checkout: o servidor recusa o total antigo", async ({ page, browser, clientIp }) => {
    const { page: admin, close } = await openAdmin(browser, clientIp);

    await addToCart(page, "ensaio-3"); // R$ 720,00
    const c = checkoutPage(page);
    await c.goto();
    await fillContact(page, customer("revalidacao"));
    await fillAddress(page);
    await choosePaymentAndReview(page, "card");
    await expect(c.total).toHaveText(brl(72_000 + SHIPPING.SP));

    // Meanwhile the price changes in the admin panel.
    await openAdminProduct(admin, "Ensaio 3");
    const form = adminForm(admin, "Dados do produto");
    await form.field("Preço (R$)").fill("745,00");
    await form.submit("Salvar produto").click();
    await expect(form.message).toContainText(/salvo/i);

    await c.submit.click();
    await expect(c.alert).toBeVisible();
    await expect(page).toHaveURL(/\/checkout$/);
    // The summary is refreshed with the server price; confirming again uses the new total.
    await expect(c.total).toHaveText(brl(74_500 + SHIPPING.SP));
    await c.submit.click();
    await page.waitForURL(/\/pagamento-teste\//);
    await expect(page.getByRole("main")).toContainText(brl(74_500 + SHIPPING.SP));
    await close();
  });

  test("foto enviada pelo painel aparece no catálogo", async ({ page, browser, clientIp }) => {
    const { page: admin, close } = await openAdmin(browser, clientIp);
    await openAdminProduct(admin, "Ensaio 1");
    const png = await sharp({ create: { width: 800, height: 1000, channels: 3, background: { r: 30, g: 30, b: 34 } } })
      .png()
      .toBuffer();
    const upload = admin.getByRole("form", { name: "Enviar imagem" });
    await upload.getByLabel("Arquivo").setInputFiles({ name: "ensaio-1.png", mimeType: "image/png", buffer: png });
    await upload.getByLabel("Texto alternativo", { exact: true }).fill("Ensaio 1 — foto de teste");
    await upload.getByRole("button", { name: "Enviar" }).click();
    await admin.waitForURL(/imagem=/);
    await expect(admin.getByRole("main").getByRole("img", { name: "Ensaio 1 — foto de teste" }).first()).toBeVisible();

    await catalogPage(page).goto("?q=Ensaio%201");
    const img = catalogPage(page).card("Ensaio 1").getByRole("img", { name: "Ensaio 1 — foto de teste" });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await close();
  });
});
