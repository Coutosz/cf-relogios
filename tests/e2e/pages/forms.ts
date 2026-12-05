import { expect, type Locator, type Page } from "@playwright/test";

/**
 * Submits a form that posts to a server action and waits until React has applied the result:
 * the button is enabled again, or gone (success replaces the form with a message). Without this,
 * a check like aria-invalid="true" can still be satisfied by the PREVIOUS attempt while the new
 * one is pending.
 */
export async function submitAndSettle(page: Page, button: Locator) {
  const response = page.waitForResponse((r) => r.request().method() === "POST" && "next-action" in r.request().headers());
  await button.click();
  await response;
  await expect(async () => {
    // Short inner timeout: the button may be replaced by the success message mid-check.
    if ((await button.count()) > 0) expect(await button.isEnabled({ timeout: 500 })).toBe(true);
  }).toPass({ timeout: 20_000 });
}

/** Newsletter opt-in (rendered in the footer of every store page). */
export function newsletterForm(scope: Locator) {
  const form = scope.locator("form").filter({ has: scope.page().getByRole("button", { name: "Inscrever" }) });
  return {
    form,
    email: form.getByRole("textbox", { name: /e-mail/i }),
    consent: form.getByRole("checkbox"),
    submit: form.getByRole("button", { name: "Inscrever" }),
    /** Success replaces the form with a status message. */
    success: scope.getByRole("status").filter({ hasText: /\S/ }),
  };
}

/** /seus-dados — LGPD data subject request. */
export function dataRequestPage(page: Page) {
  const main = page.getByRole("main");
  return {
    goto: () => page.goto("/seus-dados"),
    type: main.getByLabel("Tipo de solicitação"),
    name: main.getByLabel("Nome", { exact: true }),
    email: main.getByLabel("E-mail", { exact: true }),
    message: main.getByLabel("Descreva a solicitação"),
    submit: main.getByRole("button", { name: "Enviar solicitação" }),
    result: main.getByRole("status").filter({ hasText: /LGPD-\d{6}/ }),
  };
}
