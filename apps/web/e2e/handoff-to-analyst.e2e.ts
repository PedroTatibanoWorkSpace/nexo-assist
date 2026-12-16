import { expect, test } from "@playwright/test";
import { signIn } from "./sign-in";

test("overdue ticket goes to an analyst, who takes over and closes the conversation", async ({
  browser,
}) => {
  const employee = await (await browser.newContext()).newPage();
  await signIn(employee, "ana.souza@nexo.com.br");
  await employee.getByLabel("Mensagem").fill("Qual o status do meu chamado?");
  await employee.getByRole("button", { name: "Enviar" }).click();
  await employee.getByRole("button", { name: /INC-20311/ }).click();
  await expect(employee.getByText("prazo vencido")).toBeVisible();
  await employee.getByRole("button", { name: "Falar com um analista" }).click();
  await expect(employee.getByText(/Aguardando analista ·/)).toBeVisible();

  const analyst = await (await browser.newContext()).newPage();
  await signIn(analyst, "rafael.lima@nexo.com.br");
  await analyst.getByRole("link", { name: /Ana Souza/ }).click();
  const conversation = analyst.getByRole("region", { name: "Conversa com Ana Souza" });
  await conversation.getByRole("button", { name: "Assumir atendimento" }).click();
  await expect(employee.getByText("Rafael está atendendo")).toBeVisible();

  await employee.getByLabel("Mensagem").fill("Ainda está lento.");
  await employee.getByRole("button", { name: "Enviar" }).click();
  await expect(conversation.getByText("Ainda está lento.")).toBeVisible();

  await analyst.getByLabel("Mensagem para Ana").fill("Vou acessar seu notebook remotamente agora.");
  await analyst.getByRole("button", { name: "Enviar" }).click();
  await expect(employee.getByText("Vou acessar seu notebook remotamente agora.")).toBeVisible();

  await analyst.getByRole("button", { name: "Encerrar atendimento" }).click();
  await expect(employee.getByText(/Atendimento encerrado por Rafael Lima/)).toBeVisible();
});
