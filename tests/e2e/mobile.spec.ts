import { cartDrawer } from "./pages/cart";
import { checkoutPage } from "./pages/checkout";
import { horizontalOverflow, storeLayout } from "./pages/layout";
import { productPage } from "./pages/product";
import { brl } from "./support/data";
import { expect, test } from "./support/test";

/** Runs in the "mobile" project: 375 × 812, touch, mobile user agent. */
test.describe("celular 375 × 812", () => {
  test("páginas principais sem rolagem horizontal", async ({ page }) => {
    for (const path of ["/", "/relogios", "/colecoes", "/relogios/linha", "/carrinho", "/checkout", "/sobre", "/seus-dados", "/nao-existe"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await horizontalOverflow(page), path).toBeLessThanOrEqual(0);
    }
  });

  test("menu → catálogo → produto → sacola → checkout", async ({ page }) => {
    const layout = storeLayout(page);
    await page.goto("/");
    await expect(layout.mainNav).toBeHidden();
    await layout.menuButton.tap();
    await expect(layout.menu).toBeVisible();
    await layout.menu.getByRole("link", { name: "Relógios", exact: true }).first().tap();
    await expect(page).toHaveURL(/\/relogios$/);
    await expect(layout.menu).toBeHidden();

    await page.getByRole("main").locator('a[href="/relogios/linha"]').first().tap();
    await expect(page).toHaveURL(/\/relogios\/linha$/);
    const product = productPage(page);
    await expect(product.price(brl(80_100))).toBeVisible();
    await product.addButton.tap();

    const drawer = cartDrawer(page);
    await expect(drawer.dialog).toBeVisible();
    await expect(drawer.pixTotal).toHaveText(brl(80_100));
    const box = await drawer.dialog.boundingBox();
    expect(Math.round(box!.width)).toBeLessThanOrEqual(375); // sub-pixel layout widths
    await drawer.checkoutLink.tap();
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(checkoutPage(page).name).toBeVisible();
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });

  test("busca e filtros no celular", async ({ page }) => {
    const layout = storeLayout(page);
    await page.goto("/");
    await layout.searchButton.tap();
    await layout.searchBox.fill("Marfim");
    await layout.searchBox.press("Enter");
    await expect(page).toHaveURL(/q=Marfim/);
    await expect(page.getByRole("main").locator('a[href="/relogios/marfim"]')).toBeVisible();
  });
});
