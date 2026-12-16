import { EventEmitter } from "node:events";

export type ConversationChange = { conversationId: string; employeeId: string };

declare global {
  var conversationBus: EventEmitter | undefined;
}

const channel = "conversation_changed";

function bus(): EventEmitter {
  globalThis.conversationBus ??= new EventEmitter().setMaxListeners(0);
  return globalThis.conversationBus;
}

export function publishConversationChange(change: ConversationChange): void {
  bus().emit(channel, change);
}

export function subscribeToConversationChanges(
  listener: (change: ConversationChange) => void,
): () => void {
  bus().on(channel, listener);
  return () => bus().off(channel, listener);
}
