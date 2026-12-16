import {
  computeHandoffDueAt,
  type HandoffReason,
  labelQueue,
  type Queue,
  transitionConversation,
} from "@nexo/core";
import type { TicketsClient } from "@nexo/tickets-client";
import { logger } from "../agent/logger";
import type { Conversation, ConversationRepository } from "./conversation-repository";

export type HandoffRequest = {
  reason: HandoffReason;
  queue: Queue;
  summary: string;
  confidence: number | null;
};

export async function handOffConversation(
  conversations: ConversationRepository,
  tickets: TicketsClient,
  conversation: Conversation,
  handoff: HandoffRequest,
  now: Date,
): Promise<Conversation> {
  const updated = conversations.update(conversation.id, {
    status: transitionConversation(conversation.status, "transfer"),
    handoffReason: handoff.reason,
    handoffSummary: handoff.summary,
    handoffConfidence: handoff.confidence,
    handoffQueue: handoff.queue,
    handoffDueAt: computeHandoffDueAt(now),
    updatedAt: now,
  });
  conversations.addEvent({
    conversationId: conversation.id,
    kind: "transferred",
    actorId: null,
    detail: `Transferida para ${labelQueue(handoff.queue)}`,
    createdAt: now,
  });
  if (conversation.linkedTicketRef) {
    await tickets
      .transferTicket(
        { role: "employee", employeeId: conversation.employeeId },
        conversation.linkedTicketRef,
        handoff.reason === "critical"
          ? { queue: handoff.queue, summary: handoff.summary }
          : { summary: handoff.summary },
        `handoff-${conversation.id}-${now.getTime()}`,
      )
      .catch((error: unknown) =>
        logger.warn({
          event: "ticket_transfer_failed",
          ref: conversation.linkedTicketRef,
          error: String(error),
        }),
      );
  }
  return updated;
}
