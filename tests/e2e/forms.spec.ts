import { dataRequestPage, newsletterForm, submitAndSettle } from "./pages/forms";
import { storeLayout } from "./pages/layout";
import { expect, openAdmin, test } from "./support/test";

test.describe("LGPD e newsletter", () => {
  test("newsletter exige consentimento explícito (caixa desmarcada por padrão)", async ({ page, browser, clientIp }) => {
    await page.goto("/sobre");
    const news = newsletterForm(storeLayout(page).footer);
    await expect(news.consent).not.toBeChecked();

    const email = `qa.news.${Date.now()}@example.com`;
    await news.email.fill(email);
    await submitAndSettle(page, news.submit);
    await expect(news.consent).toHaveAttribute("aria-invalid", "true");
    await expect(news.success).toHaveCount(0);

    await news.email.fill("nao-e-email");
    await news.consent.check();
    await submitAndSettle(page, news.submit);
    await expect(news.email).toHaveAttribute("aria-invalid", "true");

    // Fill everything again: after a server-side error the form is currently reset (open defect D5).
    await news.email.fill(email);
    await news.consent.check();
    await submitAndSettle(page, news.submit);
    await expect(news.success).toBeVisible();

    // The subscription (with its consent record) shows up in the admin panel.
    const admin = await openAdmin(browser, clientIp);
    await admin.page.goto("/admin/newsletter");
    await expect(admin.page.getByRole("table", { name: "Inscritos" })).toContainText(email);
    await admin.close();
  });

  test("solicitação de titular: validação e protocolo", async ({ page, browser, clientIp }) => {
    const form = dataRequestPage(page);
    await form.goto();
    await submitAndSettle(page, form.submit);
    for (const field of [form.type, form.name, form.email, form.message]) {
      await expect(field).toHaveAttribute("aria-invalid", "true");
    }

    const email = `qa.lgpd.${Date.now()}@example.com`;
    await form.type.selectOption("access");
    await form.name.fill("Titular de Teste");
    await form.email.fill(email);
    await form.message.fill("curta");
    await submitAndSettle(page, form.submit);
    await expect(form.message).toHaveAttribute("aria-invalid", "true");

    // Fill everything again: after a server-side error the form is currently reset (open defect D5).
    await form.type.selectOption("access");
    await form.name.fill("Titular de Teste");
    await form.email.fill(email);
    await form.message.fill("Quero saber quais dados pessoais meus a loja guarda.");
    await submitAndSettle(page, form.submit);
    await expect(form.result).toBeVisible();
    const protocol = (await form.result.innerText()).match(/LGPD-\d{6}/)![0];

    const admin = await openAdmin(browser, clientIp);
    await admin.page.goto("/admin/lgpd");
    await expect(admin.page.getByRole("main")).toContainText(protocol);
    await admin.close();
  });
});

// D5 (open): the store forms post with <form action={…}> and React 19 resets uncontrolled fields after
// every action, so a server-side validation error wipes what the person typed. Expected to fail until
// fixed; Playwright reports "expected to fail, but passed" once it is, so remove the annotation then.
test.describe("D5: dados digitados continuam no formulário depois de um erro", () => {
  test.fail(true, "D5 aberto: formulários da loja são limpos depois de um erro do servidor");

  test("solicitação de titular mantém nome, e-mail e tipo", async ({ page }) => {
    const form = dataRequestPage(page);
    await form.goto();
    await form.type.selectOption("access");
    await form.name.fill("Titular de Teste");
    await form.email.fill("titular.d5@example.com");
    await form.message.fill("curta");
    await submitAndSettle(page, form.submit);
    await expect(form.message).toHaveAttribute("aria-invalid", "true");
    await expect(form.name).toHaveValue("Titular de Teste", { timeout: 5_000 });
    await expect(form.email).toHaveValue("titular.d5@example.com", { timeout: 5_000 });
  });

  test("newsletter mantém o e-mail quando falta o consentimento", async ({ page }) => {
    await page.goto("/sobre");
    const news = newsletterForm(storeLayout(page).footer);
    await news.email.fill("news.d5@example.com");
    await submitAndSettle(page, news.submit);
    await expect(news.consent).toHaveAttribute("aria-invalid", "true");
    await expect(news.email).toHaveValue("news.d5@example.com", { timeout: 5_000 });
  });
});
