import type {
  DecisionTrace,
  HandoffReason,
  Intent,
  Queue,
  RuleFiring,
  TurnAction,
} from "@nexo/core";

type SeedTraceInput = {
  intent: Intent;
  rationale: string;
  steps?: string[];
  finalAction: TurnAction;
  rules?: RuleFiring[];
  confidence: number;
  penalties?: Array<{ label: string; delta: number }>;
  handoff?: { reason: HandoffReason; queue: Queue };
};

export function seedTrace(input: SeedTraceInput): DecisionTrace {
  const penalties = input.penalties ?? [];
  const selfAssessed =
    input.confidence + penalties.reduce((total, penalty) => total + penalty.delta, 0);
  return {
    version: 1,
    understood: { intent: input.intent, rationale: input.rationale, facts: [] },
    steps: (input.steps ?? []).map((label) => ({
      tool: "listMyTickets",
      label,
      durationMs: 180,
      attempts: 1,
      outcome: "ok",
      detail: null,
    })),
    decision: {
      proposedAction: input.finalAction,
      finalAction: input.finalAction,
      handoff: input.handoff ?? null,
      rules: input.rules ?? [],
    },
    confidence: {
      score: input.confidence,
      threshold: 0.6,
      isBelowThreshold: input.confidence < 0.6,
      components: [
        { factor: "self_assessed", label: "Segurança declarada pela triagem", delta: selfAssessed },
        ...penalties.map((penalty) => ({
          factor: "seed",
          label: penalty.label,
          delta: -penalty.delta,
        })),
      ],
    },
    usage: {
      model: "dados de exemplo",
      modelCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
      costUsd: 0,
      latencyMs: 0,
    },
    promptVersion: "seed",
  };
}
