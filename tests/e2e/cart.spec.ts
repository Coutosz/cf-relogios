import { cartDrawer, cartPage } from "./pages/cart";
import { storeLayout } from "./pages/layout";
import { addToCart } from "./pages/product";
import { brl, CEP, SHIPPING } from "./support/data";
import { expect, test } from "./support/test";

test.describe("sacola", () => {
  test("adicionar, alterar quantidade, remover e esvaziar", async ({ page }) => {
    const drawer = cartDrawer(page);
    await addToCart(page, "linha");
    await expect(drawer.lines).toHaveCount(1);
    await expect(storeLayout(page).cartButton).toHaveAccessibleName("Abrir sacola, 1 item");

    await drawer.increase("Linha").click();
    await expect(drawer.quantity("Linha")).toHaveText("2");
    await expect(drawer.cardTotal).toHaveText(brl(2 * 89_000));
    await expect(drawer.pixTotal).toHaveText(brl(2 * 80_100));
    await drawer.decrease("Linha").click();
    await expect(drawer.quantity("Linha")).toHaveText("1");
    await expect(drawer.decrease("Linha")).toBeDisabled();

    await drawer.close.click();
    await addToCart(page, "ebano");
    await expect(drawer.lines).toHaveCount(2);
    await expect(drawer.subtotal).toHaveText(brl(89_000 + 129_000));

    await drawer.remove("Linha").click();
    await expect(drawer.lines).toHaveCount(1);
    await drawer.remove("Ébano").click();
    await expect(drawer.emptyCartLink).toBeVisible();
    await expect(storeLayout(page).cartButton).toHaveAccessibleName("Abrir sacola");
  });

  test("persiste entre navegação e recarga (só ids e quantidades no navegador)", async ({ page }) => {
    await addToCart(page, "marfim");
    await cartDrawer(page).increase("Marfim").click();
    await expect(cartDrawer(page).quantity("Marfim")).toHaveText("2");
    await page.goto("/sobre");
    await expect(storeLayout(page).cartButton).toHaveAccessibleName("Abrir sacola, 2 itens");
    await page.reload();
    await expect(storeLayout(page).cartButton).toHaveAccessibleName("Abrir sacola, 2 itens");

    const cart = cartPage(page);
    await cart.goto();
    await expect(cart.quantity("Marfim")).toHaveText("2");
    await expect(cart.cardTotal).toHaveText(brl(2 * 119_000));

    // The browser keeps no prices: only variant ids, quantities and preferences.
    const stored = await page.evaluate(() => localStorage.getItem("cf-cart-v1") ?? "");
    expect(stored).not.toMatch(/price|cents|total/i);
  });

  test("totais PIX x cartão: R$ 500,00 → R$ 450,00; PIX não incide sobre o frete", async ({ page }) => {
    await addToCart(page, "ensaio-1");
    const cart = cartPage(page);
    await cart.goto();
    await expect(cart.subtotal).toHaveText(brl(50_000));
    await expect(cart.cardTotal).toHaveText(brl(50_000));
    await expect(cart.pixTotal).toHaveText(brl(45_000));

    await cart.cepInput.fill(CEP.sp.cep);
    await cart.calculateShipping.click();
    await expect(cart.shipping).toHaveText(brl(SHIPPING.SP));
    await expect(cart.cardTotal).toHaveText(brl(50_000 + SHIPPING.SP));
    await expect(cart.pixTotal).toHaveText(brl(45_000 + SHIPPING.SP));
  });

  test("frete por CEP: região, CEP inválido e persistência", async ({ page }) => {
    await addToCart(page, "ensaio-2");
    const cart = cartPage(page);
    await cart.goto();
    await expect(cart.shipping).not.toContainText("R$");

    await cart.cepInput.fill(CEP.rs.cep);
    await cart.calculateShipping.click();
    await expect(cart.shipping).toHaveText(brl(SHIPPING.RS));

    await cart.cepInput.fill("00000-000");
    await cart.calculateShipping.click();
    await expect(cart.shipping).not.toContainText("R$");
    await expect(cart.cardTotal).toHaveText(brl(65_000));

    await cart.cepInput.fill(CEP.sp.cep);
    await cart.calculateShipping.click();
    await expect(cart.shipping).toHaveText(brl(SHIPPING.SP));
    await page.reload();
    await expect(cart.cepInput).toHaveValue(CEP.sp.cep);
    await expect(cart.shipping).toHaveText(brl(SHIPPING.SP));
  });

  test("cupom não acumula com o PIX: vale o maior desconto", async ({ page }) => {
    await addToCart(page, "ensaio-1"); // R$ 500,00 — PIX 10% = R$ 50,00
    const cart = cartPage(page);
    await cart.goto();

    // 5% (R$ 25,00) < PIX: the card total gets the coupon, the PIX total keeps only the PIX discount.
    await cart.couponInput.fill("qa5");
    await cart.applyCoupon.click();
    await expect(cart.couponDiscount).toHaveText(`− ${brl(2_500)}`);
    await expect(cart.cardTotal).toHaveText(brl(47_500));
    await expect(cart.pixTotal).toHaveText(brl(45_000)); // not 427,50 (stacked)

    // 20% (R$ 100,00) > PIX: the coupon wins on both methods, without the PIX on top.
    await cart.removeCoupon.click();
    await cart.couponInput.fill("QA20");
    await cart.applyCoupon.click();
    await expect(cart.cardTotal).toHaveText(brl(40_000));
    await expect(cart.pixTotal).toHaveText(brl(40_000)); // not 360,00 (stacked)

    // Minimum not reached and unknown codes change nothing.
    for (const code of ["QAMIN", "NAOEXISTE"]) {
      await cart.removeCoupon.click();
      await cart.couponInput.fill(code);
      await cart.applyCoupon.click();
      await expect(cart.summary.getByRole("status").filter({ hasText: code })).toBeVisible();
      await expect(cart.cardTotal).toHaveText(brl(50_000));
      await expect(cart.pixTotal).toHaveText(brl(45_000));
    }
  });

  test("gaveta: 'Finalizar compra' leva ao checkout e a sacola completa abre /carrinho", async ({ page }) => {
    const drawer = cartDrawer(page);
    await addToCart(page, "ensaio-3");
    await drawer.dialog.getByRole("link", { name: "Ver sacola completa" }).click();
    await expect(page).toHaveURL(/\/carrinho$/);
    await expect(drawer.dialog).toBeHidden();
    await storeLayout(page).cartButton.click();
    await drawer.checkoutLink.click();
    await expect(page).toHaveURL(/\/checkout$/);
  });
});
