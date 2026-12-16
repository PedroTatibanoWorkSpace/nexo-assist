import type { UrgencySignals } from "../priority/classify-priority";
import type { OutOfScopeArea } from "../scope/scope";
import type { Impact, TicketCategory, TicketType } from "../ticket/ticket";

export const intents = [
  "question",
  "ticket_status",
  "add_info",
  "new_ticket",
  "talk_to_human",
  "out_of_scope",
  "smalltalk",
  "unclear",
] as const;
export type Intent = (typeof intents)[number];

export type Triage = {
  intent: Intent;
  ticketRef: string | null;
  category: TicketCategory | null;
  type: TicketType | null;
  affected: Impact | "unknown" | null;
  urgency: UrgencySignals;
  outOfScopeArea: OutOfScopeArea | null;
  selfConfidence: number;
  rationale: string;
  conversationSummary: string;
};
