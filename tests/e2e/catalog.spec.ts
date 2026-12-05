import { catalogPage } from "./pages/catalog";
import { E2E_PRODUCTS, SEED } from "./support/data";
import { expect, test } from "./support/test";

/*
 * Catalog = 8 seed products + 5 fixtures ("Ensaio 1…5", R$ 500 – R$ 990, no category) = 13,
 * 12 per page. Grafite is the only product without stock.
 */
const ALL = [...Object.values(SEED).map((p) => p.name), ...E2E_PRODUCTS.map((p) => p.name)];

test.describe("catálogo", () => {
  test("lista 12 por página e pagina o restante", async ({ page }) => {
    const catalog = catalogPage(page);
    await catalog.goto();
    await expect(catalog.cards).toHaveCount(12);
    await expect(catalog.pagination).toBeVisible();
    const first = await catalog.names();
    await catalog.pageLink(2).click();
    await expect(page).toHaveURL(/pagina=2/);
    await expect(catalog.cards).toHaveCount(1);
    const second = await catalog.names();
    expect(new Set([...first, ...second])).toEqual(new Set(ALL));
    await expect(catalog.pageLink(2)).toHaveAttribute("aria-current", "page");
  });

  test("busca por nome, com ou sem acento, e estado vazio", async ({ page }) => {
    const catalog = catalogPage(page);
    await catalog.goto();
    await catalog.search.fill("Linha");
    await catalog.searchSubmit.click();
    await expect(page).toHaveURL(/\?q=Linha/);
    expect(await catalog.names()).toEqual(["Linha"]);

    // Customers often type without accents (and without the hyphen).
    for (const [term, expected] of [
      ["ebano", "Ébano"],
      ["ATLANTICO", "Atlântico"],
      ["ambar", "Âmbar"],
      ["meia noite", "Meia-Noite"],
    ] as const) {
      await catalog.goto(`?q=${encodeURIComponent(term)}`);
      expect(await catalog.names(), term).toEqual([expected]);
    }

    await catalog.goto("?q=relogio-que-nao-existe");
    await expect(catalog.cards).toHaveCount(0);
    await expect(page.getByRole("main").getByRole("link", { name: "Ver todos os relógios" })).toBeVisible();
    await catalog.clearFilters.click();
    await expect(page).toHaveURL(/\/relogios$/);
    await expect(catalog.cards).toHaveCount(12);
  });

  test("busca trata caracteres curinga literalmente", async ({ page }) => {
    const catalog = catalogPage(page);
    for (const term of ["%", "_", "\\"]) {
      await catalog.goto(`?q=${encodeURIComponent(term)}`);
      await expect(catalog.cards, term).toHaveCount(0);
    }
  });

  test("filtros de coleção, preço e estoque combinam e podem ser removidos", async ({ page }) => {
    const catalog = catalogPage(page);
    await catalog.goto();

    await catalog.filterLink("Minimalistas").click();
    await expect(page).toHaveURL(/colecao=minimalistas/);
    expect((await catalog.names()).sort()).toEqual(["Grafite", "Linha"]);

    await catalog.filterLink("Somente em estoque").click();
    await expect(page).toHaveURL(/colecao=minimalistas.*estoque=1|estoque=1.*colecao=minimalistas/);
    expect(await catalog.names()).toEqual(["Linha"]);

    await catalog.goto("?preco=1000-1500");
    expect((await catalog.names()).sort()).toEqual(["Basalto", "Marfim", "Ébano"].sort());
    await catalog.goto("?preco=acima-1500");
    expect((await catalog.names()).sort()).toEqual(["Atlântico", "Meia-Noite", "Âmbar"].sort());
    await catalog.goto("?preco=ate-1000");
    expect((await catalog.names()).sort()).toEqual(["Grafite", "Linha", ...E2E_PRODUCTS.map((p) => p.name)].sort());

    // Filter links reset the page and keep the other filters.
    await catalog.filterLink("Clássicos").click();
    await expect(page).toHaveURL(/preco=ate-1000/);
    await expect(catalog.cards).toHaveCount(0);
    await catalog.clearFilters.click();
    await expect(catalog.cards).toHaveCount(12);
  });

  test("ordenação por preço e por nome", async ({ page }) => {
    const catalog = catalogPage(page);
    const priceOf = new Map<string, number>([
      ...Object.values(SEED).map((p) => [p.name, p.priceCents] as [string, number]),
      ...E2E_PRODUCTS.map((p) => [p.name, p.priceCents] as [string, number]),
    ]);

    await catalog.goto("?ordem=menor-preco&estoque=1");
    const asc = await catalog.names();
    expect(asc).toHaveLength(12);
    expect(asc.map((n) => priceOf.get(n)!)).toEqual([...asc.map((n) => priceOf.get(n)!)].sort((a, b) => a - b));
    expect(asc[0]).toBe("Ensaio 1");

    await catalog.goto("?ordem=maior-preco");
    const desc = await catalog.names();
    expect(desc.slice(0, 3)).toEqual(["Âmbar", "Meia-Noite", "Atlântico"]);

    // "Nome (A–Z)" must follow Portuguese order: accented initials are not pushed to the end.
    await catalog.goto("?ordem=nome&estoque=1");
    const byName = await catalog.names();
    expect(byName).toEqual([...byName].sort((a, b) => a.localeCompare(b, "pt-BR")));
    expect(byName[0]).toBe("Âmbar");
  });

  test("menu de ordenação abre e aplica a opção", async ({ page }) => {
    const catalog = catalogPage(page);
    await catalog.goto();
    await catalog.sortMenu.locator("summary").click();
    await catalog.sortOption("Maior preço").click();
    await expect(page).toHaveURL(/ordem=maior-preco/);
    expect((await catalog.names())[0]).toBe("Âmbar");
  });

  test("página de coleção mostra só os modelos dela", async ({ page }) => {
    const catalog = catalogPage(page);
    await page.goto("/colecoes");
    await page.getByRole("main").locator('a[href="/colecoes/assinatura"]').first().click();
    await expect(page).toHaveURL(/\/colecoes\/assinatura$/);
    expect((await catalog.names()).sort()).toEqual(["Meia-Noite", "Âmbar"].sort());
  });
});
