import { describe, expect, it } from "vitest";
import { createTestApp } from "../testing/create-test-app";
import { buildMatchExpression } from "./match-expression";

const ana = { employee: "employee-ana" };

async function search(query: string) {
  const { send } = createTestApp();
  const response = await send(ana, `/help-center/articles?query=${encodeURIComponent(query)}`);
  return ((await response.json()) as { articles: Array<{ slug: string }> }).articles.map(
    (article) => article.slug,
  );
}

describe("help center search", () => {
  it("ranks the VPN 809 article first for the employee's own words", async () => {
    expect((await search("Meu notebook não conecta na VPN, aparece o erro 809"))[0]).toBe(
      "vpn-erro-809",
    );
  });

  it("finds the service desk hours", async () => {
    expect((await search("que horas o suporte funciona?"))[0]).toBe("horario-do-service-desk");
  });

  it("ignores accents and stopwords", async () => {
    expect((await search("pedir um MONITOR"))[0]).toBe("pedir-equipamento");
    expect(buildMatchExpression("Não é de mim")).toBe('"mim"*');
    expect(buildMatchExpression("o que é")).toBeNull();
  });

  it("returns nothing when no article matches", async () => {
    expect(await search("receita de bolo")).toEqual([]);
  });
});
