import { catalogPage } from "./pages/catalog";
import { storeLayout } from "./pages/layout";
import { expect, test } from "./support/test";

test.describe("navegação", () => {
  test("cabeçalho leva às seções principais e o logotipo volta ao início", async ({ page }) => {
    const layout = storeLayout(page);
    await page.goto("/");
    await expect(layout.mainNav).toBeVisible();
    for (const [name, url] of [
      ["Relógios", /\/relogios$/],
      ["Coleções", /\/colecoes$/],
      ["Sobre", /\/sobre$/],
      ["Atendimento", /\/atendimento$/],
    ] as const) {
      await layout.mainNav.getByRole("link", { name, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(layout.mainNav.getByRole("link", { name, exact: true })).toHaveAttribute("aria-current", "page");
    }
    await layout.homeLink.click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("todos os links internos do rodapé respondem 200", async ({ page, request }) => {
    await page.goto("/");
    const hrefs = await storeLayout(page)
      .footer.locator('a[href^="/"]')
      .evaluateAll((links) => [...new Set(links.map((a) => a.getAttribute("href")!))]);
    expect(hrefs.length).toBeGreaterThanOrEqual(8);
    for (const href of hrefs) {
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
    }
  });

  test("busca do cabeçalho abre o catálogo filtrado", async ({ page }) => {
    const layout = storeLayout(page);
    await page.goto("/sobre");
    await layout.searchButton.click();
    await expect(layout.searchBox).toBeFocused();
    await layout.searchBox.fill("Linha");
    await layout.searchBox.press("Enter");
    await expect(page).toHaveURL(/\/relogios\?q=Linha$/);
    await expect(catalogPage(page).card("Linha")).toBeVisible();
  });

  test("página inexistente responde 404 com caminho de volta", async ({ page }) => {
    for (const path of ["/nao-existe", "/relogios/modelo-que-nao-existe", "/colecoes/colecao-inexistente"]) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("main").getByRole("link", { name: /relógios/i }).first()).toBeVisible();
    }
  });

  test("link 'Pular para o conteúdo' leva o foco ao conteúdo principal", async ({ page }) => {
    const layout = storeLayout(page);
    await page.goto("/relogios");
    await page.keyboard.press("Tab");
    await expect(layout.skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(layout.main).toBeFocused();
  });
});

test.describe("preferências de som e movimento", () => {
  test("sons começam desligados e a escolha persiste", async ({ page }) => {
    const layout = storeLayout(page);
    await page.goto("/");
    await expect(layout.soundToggle).toHaveAttribute("aria-pressed", "false");
    await layout.soundToggle.click();
    await expect(layout.soundToggle).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(layout.soundToggle).toHaveAttribute("aria-pressed", "true");
    await layout.soundToggle.click();
    await expect(layout.soundToggle).toHaveAttribute("aria-pressed", "false");
  });

  test("com movimento reduzido não há animações rodando e todo o conteúdo fica visível", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    // Nothing animates (entrances, loaders, reveals) and nothing below the fold is hidden.
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running").length);
    expect(running).toBe(0);
    const hidden = await page.evaluate(
      () =>
        [...document.querySelectorAll("main section, main h2")].filter((el) => Number(getComputedStyle(el).opacity) < 1)
          .length,
    );
    expect(hidden).toBe(0);
  });
});
