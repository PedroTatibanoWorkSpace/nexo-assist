import { policy } from "../policy.config";
import type { Impact, TicketType } from "../ticket/ticket";
import { type Priority, priorityLabels } from "./priority";

export type Urgency = "stopped" | "commitment" | "degraded" | "none";

export type UrgencySignals = {
  blocksWork: boolean | null;
  hasWorkaround: boolean | null;
  sameDayCommitment: string | null;
};

export type PriorityAssessment = {
  priority: Priority;
  urgency: Urgency;
  reason: string;
};

export function assessUrgency(type: TicketType, signals: UrgencySignals): Urgency {
  if (signals.blocksWork === true && signals.hasWorkaround !== true) {
    return "stopped";
  }
  if (signals.sameDayCommitment !== null) {
    return "commitment";
  }
  return type === "REQ" ? "none" : "degraded";
}

export function classifyPriority(
  type: TicketType,
  impact: Impact,
  signals: UrgencySignals,
): PriorityAssessment {
  const urgency = assessUrgency(type, signals);
  const priority: Priority = policy.priorityMatrix[impact][urgency];
  return { priority, urgency, reason: explainPriority(priority, impact, urgency, signals) };
}

const impactPhrases: Record<Impact, string> = {
  individual: "só você",
  team: "a sua equipe",
  company: "toda a empresa",
};

function explainPriority(
  priority: Priority,
  impact: Impact,
  urgency: Urgency,
  signals: UrgencySignals,
): string {
  const label = priorityLabels[priority];
  const affected = impactPhrases[impact];
  switch (urgency) {
    case "stopped":
      return `${label}: o problema impede o trabalho e afeta ${affected}.`;
    case "commitment":
      return `${label}: há um compromisso hoje (${signals.sameDayCommitment}).`;
    case "degraded":
      return `${label}: atrapalha, mas há como contornar.`;
    case "none":
      return `${label}: é um pedido sem urgência.`;
  }
}
