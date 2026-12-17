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
  ticketRef: string | null;
};

export async function handOffConversation(
  conversations: ConversationRepository,
  tickets: TicketsClient,
  conversation: Conversation,
  handoff: HandoffRequest,
  now: Date,
): Promise<Conversation> {
  const ticketRef = handoff.ticketRef ?? conversation.linkedTicketRef;
  const updated = conversations.update(conversation.id, {
    status: transitionConversation(conversation.status, "transfer"),
    handoffReason: handoff.reason,
    handoffSummary: handoff.summary,
    handoffConfidence: handoff.confidence,
    handoffQueue: handoff.queue,
    handoffDueAt: computeHandoffDueAt(now),
    linkedTicketRef: ticketRef,
    updatedAt: now,
  });
  conversations.addEvent({
    conversationId: conversation.id,
    kind: "transferred",
    actorId: null,
    detail: `Transferida para ${labelQueue(handoff.queue)}`,
    createdAt: now,
  });
  if (ticketRef) {
    await tickets
      .transferTicket(
        { role: "employee", employeeId: conversation.employeeId },
        ticketRef,
        handoff.reason === "critical"
          ? { queue: handoff.queue, summary: handoff.summary }
          : { summary: handoff.summary },
        `handoff-${conversation.id}-${now.getTime()}`,
      )
      .catch((error: unknown) =>
        logger.warn({
          event: "ticket_transfer_failed",
          ref: ticketRef,
          error: String(error),
        }),
      );
  }
  return updated;
}
