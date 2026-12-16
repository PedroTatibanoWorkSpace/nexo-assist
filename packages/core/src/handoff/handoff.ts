import type { RuleId } from "../decision/rules";
import { policy } from "../policy.config";
import type { Priority } from "../priority/priority";
import { type Queue, queueForCategory, type TicketCategory } from "../ticket/ticket";

export const handoffReasons = [
  "employee_request",
  "critical",
  "overdue",
  "low_confidence",
  "message_limit",
  "budget_exceeded",
  "service_unavailable",
  "model_failure",
] as const;
export type HandoffReason = (typeof handoffReasons)[number];

export const handoffReasonLabels: Record<HandoffReason, string> = {
  employee_request: "Funcionário pediu um analista",
  critical: "Caso crítico",
  overdue: "Chamado vencido",
  low_confidence: "Agent pediu ajuda",
  message_limit: "Limite de mensagens da sessão",
  budget_exceeded: "Limite de uso do assistente",
  service_unavailable: "Sistema de chamados indisponível",
  model_failure: "Falha do assistente",
};

export const handoffReasonRules: Record<HandoffReason, RuleId | null> = {
  employee_request: "R5a",
  critical: "R5b",
  overdue: "R5c",
  low_confidence: "R5d",
  message_limit: "R9",
  budget_exceeded: null,
  service_unavailable: null,
  model_failure: null,
};

export function routeHandoff(context: {
  category: TicketCategory | null;
  priority: Priority | null;
}): Queue {
  if (context.priority === "critical") {
    return policy.criticalQueue;
  }
  return context.category === null ? policy.defaultQueue : queueForCategory(context.category);
}

export type HandoffSignals = {
  requested: HandoffReason | null;
  hasCriticalPriority: boolean;
  hasOverdueTicket: boolean;
  isConfidenceLow: boolean;
};

export type HandoffDecision =
  | { kind: "transfer"; reason: HandoffReason }
  | { kind: "offer"; reason: HandoffReason }
  | { kind: "none" };

export function decideHandoff(signals: HandoffSignals): HandoffDecision {
  if (signals.hasCriticalPriority) {
    return { kind: "transfer", reason: "critical" };
  }
  if (signals.requested !== null) {
    return { kind: "transfer", reason: signals.requested };
  }
  if (signals.isConfidenceLow) {
    return { kind: "transfer", reason: "low_confidence" };
  }
  if (signals.hasOverdueTicket) {
    return { kind: "offer", reason: "overdue" };
  }
  return { kind: "none" };
}
