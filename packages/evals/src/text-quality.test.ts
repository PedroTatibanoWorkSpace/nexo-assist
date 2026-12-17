import { describe, expect, it } from "vitest";
import { findTextProblems } from "./text-quality";

describe("text the employee reads", () => {
  it("accepts a direct answer", () => {
    expect(findTextProblems("O INC-20311 está em andamento. Vou chamar um analista.")).toEqual([]);
  });

  it("flags a paragraph written twice", () => {
    const refusal = "Só consigo mostrar os chamados que são seus.";
    expect(findTextProblems(`${refusal}\n\n${refusal}`)).toEqual([
      'repetiu "só consigo mostrar os chamados que são seus."',
    ]);
  });

  it("flags an announced lookup and options said to be above", () => {
    expect(findTextProblems("Vou buscar seus chamados. Escolha uma das opções acima.")).toEqual([
      'narrou "Vou buscar"',
      'narrou "opções acima"',
    ]);
  });
});
