import {
  type Deadline,
  labelCategory,
  priorityLabels,
  type Ticket,
  ticketStatusLabels,
} from "@nexo/core";
import type { MessagePart, TicketSummary } from "../conversation/message-parts";

export function summarizeTicket(ticket: Ticket): TicketSummary {
  return {
    ref: ticket.ref,
    title: ticket.title,
    status: ticket.status,
    statusLabel: ticketStatusLabels[ticket.status],
    categoryLabel: labelCategory(ticket.category),
    priority: ticket.priority,
    priorityLabel: priorityLabels[ticket.priority],
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

export function ticketCard(ticket: Ticket, deadline: Deadline): MessagePart {
  return {
    type: "ticket_card",
    ticket: {
      ...summarizeTicket(ticket),
      description: ticket.description,
      createdAt: ticket.createdAt.toISOString(),
      deadline:
        deadline.clock === "running"
          ? {
              dueAt: deadline.dueAt.toISOString(),
              isOverdue: deadline.isOverdue,
              responseTime: deadline.responseTime,
            }
          : null,
    },
  };
}

export function describeTicketForModel(ticket: Ticket) {
  return {
    ref: ticket.ref,
    type: ticket.type,
    title: ticket.title,
    category: labelCategory(ticket.category),
    priority: priorityLabels[ticket.priority],
    status: ticketStatusLabels[ticket.status],
    openedAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
  };
}
