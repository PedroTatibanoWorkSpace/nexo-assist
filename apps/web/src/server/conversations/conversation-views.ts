import { messagePartSchema } from "@nexo/agent";
import { type DecisionTrace, policy } from "@nexo/core";
import { z } from "zod";
import type {
  ChatMessage,
  ConversationEventEntry,
  ConversationState,
} from "@/conversation/chat-contract";
import type { Conversation, ConversationEvent, StoredMessage } from "./conversation-repository";

export type MessageAuthor = { name: string; queue: string | null };

const partsSchema = z.array(messagePartSchema);
const queueLabels: Record<string, string> = Object.fromEntries(
  policy.queues.map((queue) => [queue.id, queue.label]),
);

export function viewMessage(
  message: StoredMessage,
  trace: DecisionTrace | null,
  author: MessageAuthor | null = null,
): ChatMessage {
  return {
    id: message.id,
    role: message.role,
    content: message.content,
    parts: partsSchema.parse(message.parts),
    createdAt: message.createdAt.toISOString(),
    authorName: author?.name ?? null,
    authorQueue: author?.queue ? (queueLabels[author.queue] ?? author.queue) : null,
    trace,
  };
}

export function viewEvent(event: ConversationEvent): ConversationEventEntry {
  return {
    id: event.id,
    kind: event.kind,
    detail: event.detail,
    createdAt: event.createdAt.toISOString(),
  };
}

export function viewConversation(
  conversation: Conversation,
  assigneeName: string | null = null,
): ConversationState {
  return {
    id: conversation.id,
    status: conversation.status,
    messageCount: conversation.messageCount,
    messageLimit: policy.messageLimitPerSession,
    handoffDueAt: conversation.handoffDueAt?.toISOString() ?? null,
    assigneeName,
  };
}
