import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("employee describes a problem, confirms the draft and gets a ticket", async ({ page }) => {
  await signIn(page, "gabriela.rocha@nexo.com.br");

  await page
    .getByLabel("Mensagem")
    .fill("Meu notebook não conecta na VPN desde ontem. Aparece o erro 809.");
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(page.getByText("buscou na central de ajuda")).toBeVisible();

  await page.getByRole("button", { name: "Só eu" }).click();
  const draft = page.getByRole("article", { name: /Rascunho D-/ });
  await expect(draft.getByText("Aguardando confirmação")).toBeVisible();
  await expect(draft.getByText("Rede e VPN")).toBeVisible();

  await page
    .getByRole("button", { name: /Ver decisão/ })
    .last()
    .click();
  await expect(page.getByText("Confirmação antes de criar ou atualizar")).toBeVisible();

  await draft.getByRole("button", { name: /Confirmar/ }).click();
  await expect(draft.getByText(/Chamado INC-\d{5} criado/)).toBeVisible();
  await expect(
    page.getByRole("note").filter({ hasText: /Chamado INC-\d{5} criado/ }),
  ).toBeVisible();
});
