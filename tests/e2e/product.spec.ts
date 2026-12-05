import { cartDrawer } from "./pages/cart";
import { catalogPage } from "./pages/catalog";
import { choose } from "./pages/controls";
import { productPage } from "./pages/product";
import { brl, SEED } from "./support/data";
import { expect, test } from "./support/test";

test.describe("página de produto", () => {
  for (const { slug, card, pix, savings } of [
    // R$ 500,00 → R$ 450,00 (fixture product) and two seed products.
    { slug: "ensaio-1", card: 50_000, pix: 45_000, savings: 5_000 },
    { slug: "linha", card: 89_000, pix: 80_100, savings: 8_900 },
    { slug: "ebano", card: 129_000, pix: 116_100, savings: 12_900 },
  ]) {
    test(`preço no PIX e economia: ${slug} ${brl(card)} → ${brl(pix)}`, async ({ page }) => {
      const product = productPage(page);
      await product.goto(slug);
      await expect(product.price(brl(pix))).toBeVisible();
      await expect(product.price(brl(savings))).toBeVisible();
      await expect(product.price(brl(card))).toBeVisible();
    });
  }

  test("o cartão do catálogo mostra o mesmo preço PIX da página", async ({ page }) => {
    await catalogPage(page).goto("?q=Linha");
    const card = catalogPage(page).card("Linha");
    await expect(card).toContainText("R$ 801,00");
    await expect(card).toContainText("R$ 890,00");
  });

  test("troca de variante e estoque por opção", async ({ page }) => {
    const product = productPage(page);
    await product.goto("linha");
    const aco = product.variant(SEED.linha.variants.aco);
    const couro = product.variant(SEED.linha.variants.couro);
    await expect(aco).toBeChecked();
    await choose(couro);
    await expect(couro).toBeChecked();
    await expect(aco).not.toBeChecked();
    await expect(product.addButton).toBeEnabled();
    await product.addButton.click();
    const drawer = cartDrawer(page);
    await expect(drawer.line("Linha")).toContainText(SEED.linha.variants.couro);
  });

  test("produto esgotado não pode ser comprado", async ({ page }) => {
    const product = productPage(page);
    await product.goto("grafite");
    await expect(product.outOfStockButton).toBeVisible();
    await expect(product.outOfStockButton).toBeDisabled();
    await expect(product.price(brl(95_000))).toBeVisible();
    // The "in stock" filter hides it (other in-stock models may still match the word).
    const catalog = catalogPage(page);
    await catalog.goto("?q=Grafite");
    await expect(catalog.card("Grafite")).toHaveCount(1);
    await catalog.goto("?estoque=1&q=Grafite");
    await expect(catalog.card("Grafite")).toHaveCount(0);
  });

  test("galeria: miniaturas, ampliação com zoom e Esc", async ({ page }) => {
    const product = productPage(page);
    await product.goto("ebano");
    await expect(product.gallery("Ébano")).toBeVisible();
    await page.getByRole("button", { name: "Ver foto 2 de 3" }).click();
    await product.zoomButton.click();
    const dialog = product.zoomDialog("Ébano");
    await expect(dialog).toBeVisible();
    await product.zoomIn.click();
    await expect(dialog.getByRole("img", { name: /Zoom 125%/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(product.zoomButton).toBeFocused();
  });

  test("relacionados levam a outros produtos", async ({ page }) => {
    const product = productPage(page);
    await product.goto("marfim");
    const hrefs = await product.relatedLinks.evaluateAll((a) => a.map((x) => x.getAttribute("href")));
    expect(hrefs.length).toBeGreaterThan(0);
    expect(hrefs).not.toContain("/relogios/marfim");
  });

  test("não deixa adicionar mais que o estoque (Basalto: 4 unidades)", async ({ page }) => {
    const product = productPage(page);
    const drawer = cartDrawer(page);
    await product.goto("basalto");
    for (let i = 1; i <= SEED.basalto.stock; i++) {
      await product.addButton.click();
      await expect(drawer.dialog).toBeVisible();
      await expect(drawer.quantity("Basalto")).toHaveText(String(i));
      await drawer.close.click();
      await expect(drawer.dialog).toBeHidden();
    }
    await expect(product.addButton).toBeDisabled();
    // The cart stepper stops at the stock as well.
    await page.goto("/carrinho");
    await expect(page.getByRole("main").getByRole("button", { name: "Aumentar quantidade" })).toBeDisabled();
  });
});
