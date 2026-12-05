import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { cartDrawer } from "./pages/cart";
import { addToCart, productPage } from "./pages/product";
import { expect, test } from "./support/test";

/** WCAG 2.1 A/AA rules; serious and critical findings fail the test. */
async function axeViolations(page: Page) {
  const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  return result.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
}

test.describe("acessibilidade (axe-core)", () => {
  for (const path of [
    "/",
    "/relogios",
    "/relogios?q=nada-encontrado",
    "/relogios/linha",
    "/relogios/grafite",
    "/colecoes",
    "/sobre",
    "/seus-dados",
    "/nao-existe",
    "/pedido/00000000-0000-4000-8000-000000000000?t=aaaaaaaaaaaaaaaaaaaaaaaa",
    "/admin/login",
  ]) {
    test(`sem violações graves: ${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await axeViolations(page)).toEqual([]);
    });
  }

  test("sem violações graves: sacola, gaveta e checkout com itens", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await addToCart(page, "linha");
    await expect(cartDrawer(page).pixTotal).toBeVisible();
    expect(await axeViolations(page), "gaveta").toEqual([]);
    await page.goto("/carrinho");
    await expect(page.getByRole("main").getByRole("region", { name: "Resumo" })).toBeVisible();
    expect(await axeViolations(page), "carrinho").toEqual([]);
    await page.goto("/checkout");
    await expect(page.getByLabel("Nome completo")).toBeVisible();
    expect(await axeViolations(page), "checkout").toEqual([]);
  });
});

test.describe("teclado", () => {
  test("só com teclado: adicionar à sacola, foco preso na gaveta, Esc devolve o foco", async ({ page }) => {
    const product = productPage(page);
    await product.goto("ebano");

    // Tab from the top of the page to the add-to-cart button.
    let reached = false;
    for (let i = 0; i < 80 && !reached; i++) {
      await page.keyboard.press("Tab");
      reached = await product.addButton.evaluate((el) => el === document.activeElement);
    }
    expect(reached, "o botão de compra é alcançável com Tab").toBe(true);

    // Visible focus indicator on the focused control.
    const indicator = await product.addButton.evaluate((el) => {
      const s = getComputedStyle(el);
      return (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== "none";
    });
    expect(indicator, "indicador de foco visível").toBe(true);

    await page.keyboard.press("Enter");
    const drawer = cartDrawer(page);
    await expect(drawer.dialog).toBeVisible();
    await expect(drawer.lines).toHaveCount(1);

    // Focus never leaves the dialog while it is open.
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const active = document.activeElement;
        const dialog = document.querySelector("dialog[open]");
        if (!active || active === document.body) return "body";
        return dialog?.contains(active) ? `in:${active.outerHTML.slice(0, 80)}` : `OUT:${active.outerHTML.slice(0, 120)}`;
      });
      expect(where.startsWith("OUT:"), where).toBe(false);
      seen.add(where);
    }
    expect(seen.size, "a gaveta tem vários controles focáveis").toBeGreaterThan(3);

    // Keyboard operation inside the drawer: increase quantity with Enter.
    await drawer.increase("Ébano").focus();
    await page.keyboard.press("Enter");
    await expect(drawer.quantity("Ébano")).toHaveText("2");

    await page.keyboard.press("Escape");
    await expect(drawer.dialog).toBeHidden();
    await expect(product.addButton).toBeFocused();
  });

  test("menu móvel abre e fecha pelo teclado", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    const menuButton = page.getByRole("button", { name: "Abrir menu" });
    await menuButton.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();
  });
});
