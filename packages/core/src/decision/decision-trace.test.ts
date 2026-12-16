import { describe, expect, it } from "vitest";
import { decisionTraceSchema } from "./decision-trace";

const trace = {
  version: 1,
  understood: {
    intent: "new_ticket",
    rationale: "VPN com erro 809 no Windows 11, que o artigo não cobre.",
    facts: [{ label: "Categoria", value: "Rede e VPN" }],
  },
  steps: [
    {
      tool: "listMyTickets",
      label: "consultou seus chamados",
      durationMs: 182,
      attempts: 2,
      outcome: "ok",
      detail: null,
    },
  ],
  decision: {
    proposedAction: "proposed_draft",
    finalAction: "proposed_draft",
    handoff: null,
    rules: [{ rule: "R8", detail: "Alta: há um compromisso hoje (reunião às 14h)." }],
  },
  confidence: {
    score: 0.86,
    threshold: 0.6,
    isBelowThreshold: false,
    components: [
      { factor: "self_assessed", label: "Segurança declarada pela triagem", delta: 0.86 },
    ],
  },
  usage: {
    model: "claude-haiku-5-5",
    modelCalls: 2,
    inputTokens: 2310,
    outputTokens: 214,
    cacheReadTokens: 1800,
    cacheWriteTokens: 0,
    costUsd: 0.0021,
    latencyMs: 2140,
  },
  promptVersion: "responder@3a9f1c2b",
};

describe("decision trace", () => {
  it("parses a stored trace", () => {
    expect(decisionTraceSchema.parse(trace)).toEqual(trace);
  });

  it("rejects a rule that does not exist", () => {
    const unknownRule = {
      ...trace,
      decision: { ...trace.decision, rules: [{ rule: "R10", detail: "" }] },
    };
    expect(decisionTraceSchema.safeParse(unknownRule).success).toBe(false);
  });
});
