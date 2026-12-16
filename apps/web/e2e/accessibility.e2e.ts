import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { signIn } from "./sign-in";

async function violations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  return results.violations.map((violation) => `${violation.id}: ${violation.nodes.length}`);
}

test("employee screens meet WCAG AA", async ({ page }) => {
  await page.goto("/login");
  expect(await violations(page)).toEqual([]);
  await signIn(page, "elisa.prado@nexo.com.br");
  await page
    .getByRole("button", { name: /Ver decisão/ })
    .first()
    .click();
  expect(await violations(page)).toEqual([]);
  await page.goto("/perfil");
  expect(await violations(page)).toEqual([]);
});

test("analyst console meets WCAG AA", async ({ page }) => {
  await signIn(page, "marina.costa@nexo.com.br");
  await page.getByRole("link", { name: /Bruno Tavares/ }).click();
  await expect(page.getByRole("region", { name: "Conversa com Bruno Tavares" })).toBeVisible();
  expect(await violations(page)).toEqual([]);
});
