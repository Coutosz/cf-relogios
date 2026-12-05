import type { Page } from "@playwright/test";

/** /relogios and /colecoes/[slug]: search form, filter links, sort menu, product cards, pagination. */
export function catalogPage(page: Page) {
  const main = page.getByRole("main");
  const cards = main.locator('a[href^="/relogios/"]');
  return {
    goto: (query = "") => page.goto(`/relogios${query}`),
    search: main.getByRole("search").getByRole("searchbox", { name: "Buscar relógios" }),
    searchSubmit: main.getByRole("search").getByRole("button", { name: "Buscar" }),
    /** Desktop filter column (≥ 1024 px). */
    filters: main.getByRole("complementary", { name: "Filtros" }),
    filterLink: (name: string | RegExp) => main.getByRole("complementary", { name: "Filtros" }).getByRole("link", { name }),
    // Closed <details>: its links are hidden from role queries, so match the menu by its URLs.
    sortMenu: main.locator("details").filter({ has: page.locator('a[href*="ordem=menor-preco"]') }),
    sortOption: (name: string) => main.getByRole("link", { name }),
    cards,
    /** Product names in display order (the heading inside each card link). */
    names: () => cards.getByRole("heading").allInnerTexts(),
    card: (name: string) => cards.filter({ has: page.getByRole("heading", { name, exact: true }) }),
    pagination: main.getByRole("navigation", { name: "Paginação" }),
    pageLink: (n: number) => main.getByRole("navigation", { name: "Paginação" }).getByRole("link", { name: `Página ${n}`, exact: true }),
    nextPage: main.getByRole("link", { name: "Próxima página" }),
    clearFilters: main.getByRole("link", { name: "Limpar filtros" }),
    removeChip: (name: string | RegExp) => main.getByRole("link", { name }).filter({ hasText: "(remover filtro)" }),
  };
}
