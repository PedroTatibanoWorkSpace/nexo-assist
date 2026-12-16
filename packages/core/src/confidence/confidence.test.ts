import { describe, expect, it } from "vitest";
import { assessConfidence } from "./confidence";

const confident = {
  selfAssessed: 0.9,
  missingFieldCount: 0,
  isTicketReferenceAmbiguous: false,
  isIntentUnclear: false,
  hasIntentMismatch: false,
};

describe("R5d confidence", () => {
  it("starts from the triage self-assessment when nothing objective is wrong", () => {
    expect(assessConfidence(confident)).toEqual({
      score: 0.9,
      threshold: 0.6,
      isBelowThreshold: false,
      components: [
        { factor: "self_assessed", label: "Segurança declarada pela triagem", delta: 0.9 },
      ],
    });
  });

  it("subtracts a penalty for each objective signal and explains it", () => {
    const assessment = assessConfidence({
      ...confident,
      missingFieldCount: 2,
      isTicketReferenceAmbiguous: true,
    });
    expect(assessment.score).toBe(0.7);
    expect(assessment.components.map((component) => component.label)).toEqual([
      "Segurança declarada pela triagem",
      "2 campos obrigatórios faltando",
      "Mais de um chamado pode ser o citado",
    ]);
  });

  it("caps the penalty for missing fields", () => {
    expect(assessConfidence({ ...confident, missingFieldCount: 5 }).score).toBe(0.75);
  });

  it("falls below the threshold when the model and the response disagree", () => {
    const assessment = assessConfidence({
      ...confident,
      selfAssessed: 0.8,
      hasIntentMismatch: true,
    });
    expect(assessment).toMatchObject({ score: 0.55, isBelowThreshold: true });
  });

  it("never trusts a self-assessment outside 0 to 1", () => {
    expect(assessConfidence({ ...confident, selfAssessed: 7 }).score).toBe(1);
    expect(assessConfidence({ ...confident, selfAssessed: Number.NaN }).score).toBe(0);
    expect(assessConfidence({ ...confident, selfAssessed: 0.2, isIntentUnclear: true }).score).toBe(
      0,
    );
  });
});
