import type { HandoffDecision, TurnAction } from "@nexo/core";
import type { MessagePart } from "../conversation/message-parts";
import type { TurnEvidence } from "./turn-recorder";

export function inferProposedAction(evidence: TurnEvidence, parts: MessagePart[]): TurnAction {
  if (evidence.requestedHandoff) {
    return "handed_off";
  }
  const draft = parts.find((part) => part.type === "draft");
  if (draft) {
    return draft.draft.kind === "create" ? "proposed_draft" : "proposed_update";
  }
  if (evidence.isDeclined) {
    return "refused";
  }
  if (parts.some((part) => part.type === "options" || part.type === "ticket_choice")) {
    return "asked";
  }
  return "answered";
}

export function decideFinalAction(proposed: TurnAction, handoff: HandoffDecision): TurnAction {
  if (handoff.kind === "transfer") {
    return "handed_off";
  }
  if (handoff.kind === "offer") {
    return "offered_handoff";
  }
  return proposed;
}
