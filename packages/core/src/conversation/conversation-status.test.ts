import { describe, expect, it } from "vitest";
import {
  type ConversationEvent,
  type ConversationStatus,
  canTransitionConversation,
  InvalidConversationTransitionError,
  transitionConversation,
} from "./conversation-status";

describe("conversation status machine", () => {
  const valid: Array<[ConversationStatus, ConversationEvent, ConversationStatus]> = [
    ["agent", "transfer", "waiting_analyst"],
    ["agent", "close", "closed"],
    ["waiting_analyst", "assume", "with_analyst"],
    ["waiting_analyst", "return", "agent"],
    ["with_analyst", "return", "agent"],
    ["with_analyst", "close", "closed"],
  ];

  it.each(valid)("moves from %s on %s to %s", (from, event, to) => {
    expect(transitionConversation(from, event)).toBe(to);
  });

  const invalid: Array<[ConversationStatus, ConversationEvent]> = [
    ["agent", "assume"],
    ["agent", "return"],
    ["waiting_analyst", "transfer"],
    ["waiting_analyst", "close"],
    ["with_analyst", "assume"],
    ["with_analyst", "transfer"],
    ["closed", "transfer"],
    ["closed", "assume"],
    ["closed", "return"],
    ["closed", "close"],
  ];

  it.each(invalid)("refuses to leave %s on %s", (from, event) => {
    expect(canTransitionConversation(from, event)).toBe(false);
    expect(() => transitionConversation(from, event)).toThrow(InvalidConversationTransitionError);
  });
});
