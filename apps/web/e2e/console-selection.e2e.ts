import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("the analyst stays on the conversation they just took over", async ({ page }) => {
  await signIn(page, "rafael.lima@nexo.com.br");
  const selected = page.getByRole("region", { name: /^Conversa com / });
  const name = await selected.getAttribute("aria-label");
  expect(name).not.toBeNull();
  await selected.getByRole("button", { name: "Assumir atendimento" }).click();
  const sameConversation = page.getByRole("region", { name: name ?? "" });
  await expect(
    sameConversation.getByRole("button", { name: "Encerrar atendimento" }),
  ).toBeVisible();
});
