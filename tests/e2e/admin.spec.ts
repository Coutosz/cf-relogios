import { ADMIN_ROUTES, ADMIN_STATUS, adminForm, adminLogin, adminOrderPage, adminShell, signIn } from "./pages/admin";
import { cartPage } from "./pages/cart";
import { horizontalOverflow } from "./pages/layout";
import { checkoutToFakePayment } from "./pages/checkout";
import { fakePaymentPage, orderPage } from "./pages/orders";
import { addToCart } from "./pages/product";
import { brl } from "./support/data";
import { customer, expect, openAdmin, test } from "./support/test";

const loginUrl = /\/admin\/login$/;

test.describe("admin — acesso", () => {
  test("sem sessão, toda rota do painel redireciona para o login (HTTP)", async ({ request }) => {
    for (const route of ADMIN_ROUTES) {
      const res = await request.get(route, { maxRedirects: 0 });
      expect([303, 307, 308], route).toContain(res.status());
      expect(res.headers()["location"], route).toMatch(loginUrl);
      expect(res.headers()["cache-control"] ?? "", route).not.toMatch(/public/);
    }
  });

  test("cookie de sessão forjado não passa da autorização no servidor", async ({ request, baseURL }) => {
    const forged = { Cookie: "cf_admin=forjado-0123456789abcdef0123456789abcdef" };
    for (const route of ADMIN_ROUTES) {
      const res = await request.get(route, { maxRedirects: 0, headers: forged });
      const body = res.status() === 200 ? await res.text() : "";
      // Either an HTTP redirect, or (streamed RSC) a redirect to the login page — never panel data.
      if (res.status() === 200) {
        expect(body, route).toContain("/admin/login");
        expect(body, route).not.toContain("Sair");
      } else {
        expect([303, 307, 308], route).toContain(res.status());
        expect(res.headers()["location"], route).toMatch(loginUrl);
      }
    }
    // Upload route: anonymous → login (303), never processed.
    const upload = await request.post("/api/admin/products/1/images", {
      headers: { ...forged, Origin: new URL(baseURL!).origin },
      multipart: { alt: "teste", file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } },
      maxRedirects: 0,
    });
    expect(upload.status()).toBe(303);
    expect(upload.headers()["location"]).toMatch(loginUrl);
  });

  test("upload de imagem recusa outra origem mesmo com sessão", async ({ browser, clientIp }) => {
    const admin = await openAdmin(browser, clientIp);
    const res = await admin.page.request.post("/api/admin/products/1/images", {
      headers: { Origin: "https://evil.example" },
      multipart: { alt: "teste", file: { name: "a.png", mimeType: "image/png", buffer: Buffer.from("x") } },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(403);
    await admin.close();
  });

  test("login: senha errada, senha certa e sair", async ({ page }) => {
    const email = process.env.E2E_ADMIN_EMAIL!;
    const login = adminLogin(page);
    await signIn(page, email, "senha-errada-123456");
    await expect(login.form.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(loginUrl);

    await signIn(page, email, process.env.E2E_ADMIN_PASSWORD!);
    await page.waitForURL(/\/admin$/);
    const shell = adminShell(page);
    await expect(shell.nav).toBeVisible();
    // Signed in, the login page sends back to the panel.
    await page.goto("/admin/login");
    await expect(page).toHaveURL(/\/admin$/);

    await shell.logout.click();
    await page.waitForURL(loginUrl);
    await page.goto("/admin/pedidos");
    await expect(page).toHaveURL(loginUrl);
  });

  test("limite de tentativas de login por e-mail", async ({ page }) => {
    const login = adminLogin(page);
    const messages: string[] = [];
    for (let i = 0; i < 6; i++) {
      await signIn(page, "forca-bruta@cfrelogios.test", `tentativa-${i}-abcdefgh`);
      const alert = login.form.getByRole("alert");
      await expect(alert).toBeVisible();
      messages.push((await alert.innerText()).trim());
    }
    // The first 5 get the generic error; the 6th is throttled with a different message.
    expect(new Set(messages.slice(0, 5)).size).toBe(1);
    expect(messages[5]).not.toBe(messages[0]);
  });
});

test.describe("admin — operação", () => {
  test("pedido pago passa por preparação, envio (com rastreio) e entrega", async ({ page, browser, clientIp }) => {
    await addToCart(page, "atlantico");
    // A long e-mail on purpose: it must wrap in the admin order page instead of widening it.
    const buyer = customer("transicoes");
    buyer.email = buyer.email.replace("@", ".com-um-endereco-de-email-bem-comprido@");
    const order = await checkoutToFakePayment(page, buyer, "card");
    await fakePaymentPage(page).approve.click();
    await page.waitForURL(`**${order.orderUrl}`);

    const admin = await openAdmin(browser, clientIp);
    const adminOrder = adminOrderPage(admin.page);
    await adminOrder.goto(order.orderId);
    await expect(adminOrder.status(ADMIN_STATUS.paid)).toBeVisible();
    // Only the transitions allowed from "paid" are offered.
    await expect(adminOrder.transition("Marcar como enviado").form).toHaveCount(0);

    await adminOrder.transition("Marcar em preparação").submit("Marcar em preparação").click();
    await expect(adminOrder.status(ADMIN_STATUS.preparing)).toBeVisible();

    const ship = adminOrder.transition("Marcar como enviado");
    await ship.field("Código de rastreio").fill("BR123456789BR");
    await ship.submit("Marcar como enviado").click();
    await expect(adminOrder.status(ADMIN_STATUS.shipped)).toBeVisible();

    await adminOrder.transition("Marcar como entregue").submit("Marcar como entregue").click();
    await expect(adminOrder.status(ADMIN_STATUS.delivered)).toBeVisible();
    await expect(admin.page.getByRole("form", { name: /^Marcar/ })).toHaveCount(0);

    // No horizontal page scroll in the admin: long values wrap, wide tables scroll inside their card.
    for (const width of [1440, 1280, 375]) {
      await admin.page.setViewportSize({ width, height: 900 });
      expect(await horizontalOverflow(admin.page), `pedido @${width}px`).toBeLessThanOrEqual(0);
    }
    await admin.page.goto("/admin");
    expect(await horizontalOverflow(admin.page), "painel @375px").toBeLessThanOrEqual(0);

    // The customer sees the tracking code on the order page.
    await orderPage(page).goto(order.orderUrl);
    await expect(page.getByRole("main")).toContainText("BR123456789BR");
    await admin.close();
  });

  test("cupom criado no painel vale na sacola; desativado deixa de valer", async ({ page, browser, clientIp }) => {
    const admin = await openAdmin(browser, clientIp);
    const code = `QAPAINEL${Date.now() % 100000}`;
    await admin.page.goto("/admin/cupons/novo");
    const create = adminForm(admin.page, "Novo cupom");
    await create.field("Código").fill(code.toLowerCase());
    await create.field("Tipo").selectOption("fixed");
    await create.field("Valor").fill("70,00");
    await create.submit("Criar cupom").click();
    await admin.page.waitForURL(/\/admin\/cupons\/\d+/);
    await expect(admin.page.getByRole("main")).toContainText(code);

    await addToCart(page, "ensaio-4"); // R$ 780,00: cupom R$ 70,00 no cartão; no PIX vale o PIX (R$ 78,00)
    const cart = cartPage(page);
    await cart.goto();
    await cart.couponInput.fill(code);
    await cart.applyCoupon.click();
    await expect(cart.cardTotal).toHaveText(brl(78_000 - 7_000));
    await expect(cart.pixTotal).toHaveText(brl(78_000 - 7_800));

    const edit = adminForm(admin.page, "Dados do cupom");
    await edit.checkbox("Ativo").uncheck();
    await edit.submit("Salvar cupom").click();
    await expect(edit.message).toContainText(/salvo/i);

    await page.reload();
    await expect(cart.summary.getByRole("status").filter({ hasText: code })).toBeVisible();
    await expect(cart.cardTotal).toHaveText(brl(78_000));
    await admin.close();
  });
});
