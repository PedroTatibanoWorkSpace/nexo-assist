import {
  type ConfidenceAssessment,
  type DecisionTrace,
  type HandoffReason,
  impactLabels,
  labelCategory,
  type Queue,
  type RuleFiring,
  type ToolStep,
  type Triage,
  type TurnAction,
} from "@nexo/core";
import type { ModelUsage } from "../model/model-usage";

type TraceInput = {
  triage: Triage | null;
  rationaleWithoutTriage: string;
  steps: ToolStep[];
  rules: RuleFiring[];
  proposedAction: TurnAction | null;
  finalAction: TurnAction;
  handoff: { reason: HandoffReason; queue: Queue } | null;
  confidence: ConfidenceAssessment | null;
  usage: ModelUsage;
  model: string;
  latencyMs: number;
  promptVersion: string;
};

export function buildTrace(input: TraceInput): DecisionTrace {
  return {
    version: 1,
    understood: {
      intent: input.triage?.intent ?? null,
      rationale: input.triage?.rationale ?? input.rationaleWithoutTriage,
      facts: input.triage ? describeFacts(input.triage) : [],
    },
    steps: input.steps,
    decision: {
      proposedAction: input.proposedAction,
      finalAction: input.finalAction,
      handoff: input.handoff,
      rules: input.rules,
    },
    confidence: input.confidence,
    usage: {
      model: input.model,
      modelCalls: input.usage.modelCalls,
      inputTokens: input.usage.inputTokens,
      outputTokens: input.usage.outputTokens,
      cacheReadTokens: input.usage.cacheReadTokens,
      cacheWriteTokens: input.usage.cacheWriteTokens,
      costUsd: Math.round(input.usage.costUsd * 1_000_000) / 1_000_000,
      latencyMs: input.latencyMs,
    },
    promptVersion: input.promptVersion,
  };
}

const yesNo = (value: boolean) => (value ? "sim" : "não");

function describeFacts(triage: Triage): Array<{ label: string; value: string }> {
  const { urgency } = triage;
  const facts: Array<[string, string | null]> = [
    ["Chamado citado", triage.ticketRef],
    ["Categoria", triage.category ? labelCategory(triage.category) : null],
    ["Tipo", triage.type === null ? null : triage.type === "INC" ? "Incidente" : "Requisição"],
    [
      "Afetados",
      triage.affected === null
        ? null
        : triage.affected === "unknown"
          ? "Não sabe"
          : impactLabels[triage.affected],
    ],
    ["Impede o trabalho", urgency.blocksWork === null ? null : yesNo(urgency.blocksWork)],
    ["Tem alternativa", urgency.hasWorkaround === null ? null : yesNo(urgency.hasWorkaround)],
    ["Compromisso hoje", urgency.sameDayCommitment],
    ["Área", triage.outOfScopeArea],
  ];
  return facts.flatMap(([label, value]) => (value === null ? [] : [{ label, value }]));
}
