import type { Page } from "@playwright/test";

/**
 * Store shell: header controls, mobile menu, footer. Selectors are roles + accessible names
 * (they survive copy and visual changes); update here if a control is renamed.
 */
export function storeLayout(page: Page) {
  const header = page.getByRole("banner");
  return {
    header,
    homeLink: page.getByRole("link", { name: /CF Relógios — início/ }),
    mainNav: page.getByRole("navigation", { name: "Principal" }),
    menuButton: page.getByRole("button", { name: "Abrir menu" }),
    menu: page.getByRole("dialog", { name: "Menu" }),
    searchButton: header.getByRole("button", { name: "Buscar relógios" }),
    searchBox: page.locator("#painel-busca").getByRole("searchbox"),
    soundToggle: page.getByRole("button", { name: "Sons da interface" }),
    cartButton: page.getByRole("link", { name: /^Abrir sacola/ }),
    skipLink: page.getByRole("link", { name: "Pular para o conteúdo" }),
    footer: page.getByRole("contentinfo"),
    main: page.getByRole("main"),
  };
}

/** Horizontal overflow in px (0 = nothing sticks out of the viewport). */
export function horizontalOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
}
