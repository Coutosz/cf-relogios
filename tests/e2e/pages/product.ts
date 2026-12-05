import { expect, type Page } from "@playwright/test";
import { cartDrawer } from "./cart";
import { choose } from "./controls";

const ADD_BUTTON = /^(Adicionar à sacola|Adicionado à sacola|Esgotado)$/;

/** /relogios/[slug]: gallery, prices, variant options and the add-to-cart button. */
export function productPage(page: Page) {
  const main = page.getByRole("main");
  const addButton = main.getByRole("button", { name: ADD_BUTTON });
  // Innermost block that holds both the prices and the add button (the purchase panel).
  // `has` is resolved inside each candidate block, so it takes a page-relative locator.
  const purchase = main
    .locator("div")
    .filter({ has: page.getByRole("button", { name: ADD_BUTTON }) })
    .filter({ hasText: "R$" })
    .last();
  return {
    goto: (slug: string) => page.goto(`/relogios/${slug}`),
    title: main.getByRole("heading", { level: 1 }),
    purchase,
    addButton,
    outOfStockButton: main.getByRole("button", { name: "Esgotado" }),
    variant: (name: string) => main.getByRole("radio", { name: new RegExp(`^${name}`) }),
    /** Exact amount (e.g. "R$ 801,00") inside the purchase panel. */
    price: (text: string) => purchase.getByText(text, { exact: true }),
    gallery: (name: string) => main.getByRole("group", { name: `Fotos de ${name}` }),
    zoomButton: main.getByRole("button", { name: "Ampliar", exact: true }),
    zoomDialog: (name: string) => page.getByRole("dialog", { name }),
    zoomIn: page.getByRole("button", { name: "Ampliar zoom" }),
    closeZoom: page.getByRole("button", { name: "Fechar visualização ampliada" }),
    breadcrumb: main.getByRole("navigation", { name: "Trilha de navegação" }),
    relatedLinks: main.locator('a[href^="/relogios/"]'),
  };
}

/** Opens a product page and adds the (optionally chosen) variant to the cart; the drawer opens. */
export async function addToCart(page: Page, slug: string, variant?: string) {
  const product = productPage(page);
  await product.goto(slug);
  if (variant) await choose(product.variant(variant));
  await product.addButton.click();
  await expect(cartDrawer(page).dialog).toBeVisible();
}
