import { expect, type Locator } from "@playwright/test";

/**
 * Picks a styled option whose native radio/checkbox is visually hidden (sr-only) inside its
 * <label> (payment method, product variant): clicks the label, as a person would, then checks
 * that the input really is selected.
 */
export async function choose(control: Locator) {
  await control.locator("xpath=ancestor::label[1]").click();
  await expect(control).toBeChecked();
}

/** Label text matcher that tolerates the required-field marker ("Código *"). */
export function fieldLabel(label: string) {
  return new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\*?$`);
}
