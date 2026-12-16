import { type MessagePart, messagePartSchema } from "@nexo/agent";
import { type ConversationStatus, type DecisionTrace, policy } from "@nexo/core";
import { z } from "zod";
import type { Conversation, ConversationEvent, StoredMessage } from "./conversation-repository";

export type ChatMessageView = {
  id: string;
  role: StoredMessage["role"];
  content: string;
  parts: MessagePart[];
  createdAt: string;
  trace: DecisionTrace | null;
};

export type ConversationEventView = {
  id: number;
  kind: ConversationEvent["kind"];
  detail: string;
  createdAt: string;
};

export type ConversationView = {
  id: string;
  status: ConversationStatus;
  messageCount: number;
  messageLimit: number;
  handoffDueAt: string | null;
};

const partsSchema = z.array(messagePartSchema);

export function viewMessage(message: StoredMessage, trace: DecisionTrace | null): ChatMessageView {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    parts: partsSchema.parse(message.parts),
    createdAt: message.createdAt.toISOString(),
    trace,
  };
}

export function viewEvent(event: ConversationEvent): ConversationEventView {
  return {
    id: event.id,
    kind: event.kind,
    detail: event.detail,
    createdAt: event.createdAt.toISOString(),
  };
}

export function viewConversation(conversation: Conversation): ConversationView {
  return {
    id: conversation.id,
    status: conversation.status,
    messageCount: conversation.messageCount,
    messageLimit: policy.messageLimitPerSession,
    handoffDueAt: conversation.handoffDueAt?.toISOString() ?? null,
  };
}
