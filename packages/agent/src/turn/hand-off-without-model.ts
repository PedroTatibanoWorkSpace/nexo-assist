import type { DecisionTrace, HandoffReason, Queue, RuleFiring } from "@nexo/core";
import { emptyUsage } from "../model/model-usage";
import { buildTrace } from "./build-trace";
import { composeHandoffMessage } from "./handoff-message";

export function handOffWithoutModel(input: {
  reason: HandoffReason;
  queue: Queue;
  rules: RuleFiring[];
  lead: string;
}): { text: string; trace: DecisionTrace } {
  return {
    text: `${input.lead} ${composeHandoffMessage(input.reason, input.queue)}`.trim(),
    trace: buildTrace({
      triage: null,
      rationaleWithoutTriage: "Decidido por regra, sem chamar o modelo.",
      steps: [],
      rules: input.rules,
      proposedAction: null,
      finalAction: "handed_off",
      handoff: { reason: input.reason, queue: input.queue },
      confidence: null,
      usage: emptyUsage,
      model: "nenhum",
      latencyMs: 0,
      promptVersion: "sem modelo",
    }),
  };
}
