import { assessConfidence, type ConfidenceAssessment } from "../confidence/confidence";
import type { RuleFiring } from "../decision/rules";
import type { HandoffReason } from "../handoff/handoff";
import { policy } from "../policy.config";
import { classifyPriority } from "../priority/classify-priority";
import { buildScopeRedirect } from "../scope/scope";
import type { Intent, Triage } from "../triage/triage";

export type ToolName = (typeof policy.toolsByIntent)[keyof typeof policy.toolsByIntent][number];

export type ConfidenceContext = {
  openTicketCount: number;
  consecutiveUnclearTurns: number;
};

export type TurnPlan = { confidence: ConfidenceAssessment; rules: RuleFiring[] } & (
  | { action: "redirect"; message: string }
  | { action: "handoff"; reason: HandoffReason }
  | {
      action: "respond";
      intent: RespondingIntent;
      tools: readonly ToolName[];
      requiresTool: boolean;
    }
);

export type RespondingIntent = keyof typeof policy.toolsByIntent;

export function assessTurnConfidence(
  triage: Triage,
  context: ConfidenceContext,
  hasIntentMismatch: boolean,
): ConfidenceAssessment {
  return assessConfidence({
    selfAssessed: triage.selfConfidence,
    isTicketReferenceAmbiguous: isTicketReferenceAmbiguous(triage, context),
    isIntentUnclear: triage.intent === "unclear",
    hasIntentMismatch,
  });
}

export function planTurn(triage: Triage, context: ConfidenceContext): TurnPlan {
  const confidence = assessTurnConfidence(triage, context, false);

  if (triage.intent === "out_of_scope") {
    const area = triage.outOfScopeArea ?? "other";
    return {
      action: "redirect",
      message: buildScopeRedirect(area),
      confidence,
      rules: [
        { rule: "R7", detail: `Assunto fora de TI (${area}) redirecionado sem chamar o modelo.` },
      ],
    };
  }
  if (triage.intent === "talk_to_human") {
    return handoff("employee_request", confidence, {
      rule: "R5a",
      detail: "O funcionário pediu para falar com um analista.",
    });
  }
  if (triage.intent === "unclear" && context.consecutiveUnclearTurns < policy.maxClarifyingTurns) {
    return {
      action: "respond",
      intent: "unclear",
      tools: policy.toolsByIntent.unclear,
      requiresTool: false,
      confidence,
      rules: [],
    };
  }
  if (isCriticalFromSignals(triage)) {
    return handoff("critical", confidence, {
      rule: "R5b",
      detail: "Parado para a equipe ou para a empresa: transferido antes de montar o chamado.",
    });
  }
  if (triage.intent === "unclear" || confidence.isBelowThreshold) {
    return handoff("low_confidence", confidence, {
      rule: "R5d",
      detail: `Confiança ${percent(confidence.score)} abaixo do limiar de ${percent(confidence.threshold)}.`,
    });
  }
  const intent = isRespondingIntent(triage.intent) ? triage.intent : "unclear";
  return {
    action: "respond",
    intent,
    tools: policy.toolsByIntent[intent],
    requiresTool: isAnsweredFromTools(intent),
    confidence,
    rules: [],
  };
}

export function isAnsweredFromTools(intent: Intent): boolean {
  return policy.intentsAnsweredFromTools.some((answered) => answered === intent);
}

export function percent(score: number): string {
  return `${Math.round(score * 100)}%`;
}

function handoff(
  reason: HandoffReason,
  confidence: ConfidenceAssessment,
  firing: RuleFiring,
): TurnPlan {
  return { action: "handoff", reason, confidence, rules: [firing] };
}

function isCriticalFromSignals(triage: Triage): boolean {
  if (triage.intent !== "new_ticket" || triage.affected === null || triage.affected === "unknown") {
    return false;
  }
  return (
    classifyPriority(triage.type ?? "INC", triage.affected, triage.urgency).priority === "critical"
  );
}

function isRespondingIntent(intent: Intent): intent is RespondingIntent {
  return Object.hasOwn(policy.toolsByIntent, intent);
}

function isTicketReferenceAmbiguous(triage: Triage, context: ConfidenceContext): boolean {
  const refersToOneTicket = triage.intent === "ticket_status" || triage.intent === "add_info";
  return refersToOneTicket && triage.ticketRef === null && context.openTicketCount > 1;
}
