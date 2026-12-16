import type { Triage } from "../triage/triage";

export function buildTriage(overrides: Partial<Triage> = {}): Triage {
  return {
    intent: "question",
    ticketRef: null,
    category: null,
    type: null,
    affected: null,
    urgency: { blocksWork: null, hasWorkaround: null, sameDayCommitment: null },
    outOfScopeArea: null,
    selfConfidence: 0.9,
    rationale: "Pergunta sobre o horário do service desk.",
    conversationSummary: "",
    ...overrides,
  };
}
