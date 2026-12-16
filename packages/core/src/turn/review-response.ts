import type { ConfidenceAssessment } from "../confidence/confidence";
import type { RuleFiring } from "../decision/rules";
import { decideHandoff, type HandoffDecision, type HandoffReason } from "../handoff/handoff";
import { policy } from "../policy.config";
import type { Priority } from "../priority/priority";
import type { Triage } from "../triage/triage";
import { assessTurnConfidence, type ConfidenceContext, percent, type ToolName } from "./plan-turn";

export type ResponseEvidence = {
  calledTools: readonly ToolName[];
  overdueTicketRefs: readonly string[];
  draftPriority: Priority | null;
  requestedHandoff: HandoffReason | null;
};

export type ResponseReview = {
  confidence: ConfidenceAssessment;
  handoff: HandoffDecision;
  rules: RuleFiring[];
};

export function reviewResponse(
  triage: Triage,
  context: ConfidenceContext,
  evidence: ResponseEvidence,
): ResponseReview {
  const needsTools = policy.intentsAnsweredFromTools.some((intent) => intent === triage.intent);
  const consultedSomething = evidence.calledTools.some(
    (tool) => tool !== "askOptions" && tool !== "requestHandoff",
  );
  const hasIntentMismatch = needsTools && !consultedSomething;
  const confidence = assessTurnConfidence(triage, context, hasIntentMismatch);
  const handoff = decideHandoff({
    requested: evidence.requestedHandoff,
    hasCriticalPriority: evidence.draftPriority === "critical",
    hasOverdueTicket: evidence.overdueTicketRefs.length > 0,
    isConfidenceLow: confidence.isBelowThreshold,
  });
  return { confidence, handoff, rules: explain(handoff, confidence, evidence) };
}

function explain(
  handoff: HandoffDecision,
  confidence: ConfidenceAssessment,
  evidence: ResponseEvidence,
): RuleFiring[] {
  if (handoff.kind === "none") {
    return [];
  }
  switch (handoff.reason) {
    case "critical":
      return [{ rule: "R5b", detail: "Prioridade crítica: transferido na hora, com resumo." }];
    case "overdue":
      return [
        {
          rule: "R5c",
          detail: `${evidence.overdueTicketRefs.join(", ")} passou do prazo: ofereceu um analista.`,
        },
      ];
    case "low_confidence":
      return [
        {
          rule: "R5d",
          detail: `Confiança ${percent(confidence.score)} abaixo do limiar de ${percent(confidence.threshold)}.`,
        },
      ];
    case "employee_request":
      return [{ rule: "R5a", detail: "O funcionário aceitou falar com um analista." }];
    default:
      return [];
  }
}
