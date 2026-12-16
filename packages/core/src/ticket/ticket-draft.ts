import { z } from "zod";
import { computeDueAt, describePriorityResponseTime } from "../deadline/deadline";
import { policy } from "../policy.config";
import { classifyPriority, type UrgencySignals } from "../priority/classify-priority";
import type { Priority } from "../priority/priority";
import {
  type Impact,
  type Queue,
  queueForCategory,
  type TicketCategory,
  type TicketType,
} from "./ticket";

const draftFields = ["title", "description", "type", "category", "affected"] as const;
export type DraftField = (typeof draftFields)[number];

export const draftFieldLabels: Record<DraftField, string> = {
  title: "um título curto",
  description: "o que está acontecendo",
  type: "se é um problema ou um pedido",
  category: "a categoria",
  affected: "quem está sendo afetado",
};

export type TicketDraftInput = {
  title: string | null;
  description: string | null;
  type: TicketType | null;
  category: TicketCategory | null;
  affected: Impact | "unknown" | null;
  urgency: UrgencySignals;
};

export type TicketDraft = {
  type: TicketType;
  category: TicketCategory;
  title: string;
  description: string;
  affected: Impact;
  priority: Priority;
  priorityReason: string;
  assumptions: string[];
  queue: Queue;
  dueAt: Date;
  responseTime: string;
};

export type TicketDraftAssessment =
  { isComplete: false; missingFields: DraftField[] } | { isComplete: true; draft: TicketDraft };

const titleSchema = z.string().trim().min(3).max(120);
const descriptionSchema = z.string().trim().min(10).max(2000);

export function assessTicketDraft(input: TicketDraftInput, now: Date): TicketDraftAssessment {
  const title = titleSchema.safeParse(input.title);
  const description = descriptionSchema.safeParse(input.description);
  const { type, category, affected } = input;

  const presence: Record<DraftField, boolean> = {
    title: title.success,
    description: description.success,
    type: type !== null,
    category: category !== null,
    affected: affected !== null,
  };
  const missingFields = draftFields.filter((field) => !presence[field]);

  if (!title.success || !description.success || !type || !category || !affected) {
    return { isComplete: false, missingFields };
  }

  const isImpactUnknown = affected === "unknown";
  const impact: Impact = isImpactUnknown ? "individual" : affected;
  const { priority, reason } = classifyPriority(type, impact, input.urgency);

  return {
    isComplete: true,
    draft: {
      type,
      category,
      title: title.data,
      description: description.data,
      affected: impact,
      priority,
      priorityReason: reason,
      assumptions: isImpactUnknown
        ? ["Considerei que só você é afetado, porque não se sabe quem mais está com o problema."]
        : [],
      queue: priority === "critical" ? policy.criticalQueue : queueForCategory(category),
      dueAt: computeDueAt(now, priority),
      responseTime: describePriorityResponseTime(priority),
    },
  };
}
