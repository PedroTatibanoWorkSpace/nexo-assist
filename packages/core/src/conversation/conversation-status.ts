export type ConversationStatus = "agent" | "waiting_analyst" | "with_analyst" | "closed";
export type ConversationEvent = "transfer" | "assume" | "return" | "close";

const transitions: Record<
  ConversationStatus,
  Partial<Record<ConversationEvent, ConversationStatus>>
> = {
  agent: { transfer: "waiting_analyst", close: "closed" },
  waiting_analyst: { assume: "with_analyst", return: "agent" },
  with_analyst: { return: "agent", close: "closed" },
  closed: {},
};

export class InvalidConversationTransitionError extends Error {
  constructor(
    readonly from: ConversationStatus,
    readonly event: ConversationEvent,
  ) {
    super(`Cannot ${event} a conversation in status ${from}`);
    this.name = "InvalidConversationTransitionError";
  }
}

export function transitionConversation(
  from: ConversationStatus,
  event: ConversationEvent,
): ConversationStatus {
  const to = transitions[from][event];
  if (to === undefined) {
    throw new InvalidConversationTransitionError(from, event);
  }
  return to;
}

export function canTransitionConversation(
  from: ConversationStatus,
  event: ConversationEvent,
): boolean {
  return transitions[from][event] !== undefined;
}
