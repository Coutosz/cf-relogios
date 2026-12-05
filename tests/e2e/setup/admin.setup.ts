import { mkdirSync } from "node:fs";
import path from "node:path";
import { adminShell, signIn } from "../pages/admin";
import { ADMIN_STATE, expect, test } from "../support/test";

/**
 * Signs the QA admin in ONCE and saves the session for the other projects. The login is limited
 * to 5 attempts per e-mail every 15 minutes, so specs reuse this state instead of signing in.
 */
test("sessão do administrador de QA", async ({ page }) => {
  await signIn(page, process.env.E2E_ADMIN_EMAIL!, process.env.E2E_ADMIN_PASSWORD!);
  await page.waitForURL("**/admin");
  await expect(adminShell(page).nav).toBeVisible();
  mkdirSync(path.dirname(ADMIN_STATE), { recursive: true });
  await page.context().storageState({ path: ADMIN_STATE });
});
