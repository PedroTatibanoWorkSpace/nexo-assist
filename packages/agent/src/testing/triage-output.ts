import type { TriageOutput } from "../triage/triage-schema";

export function triageOutput(
  overrides: Partial<TriageOutput> & Pick<TriageOutput, "intent">,
): TriageOutput {
  return {
    ticketRef: null,
    category: null,
    type: null,
    affected: null,
    blocksWork: null,
    hasWorkaround: null,
    sameDayCommitment: null,
    outOfScopeArea: null,
    selfConfidence: 0.9,
    rationale: "Roteiro de teste.",
    conversationSummary: "",
    ...overrides,
  };
}
