import {
  handoffReasons,
  labelCategory,
  labelQueue,
  priorityLabels,
  queueSchema,
  type Ticket,
  ticketStatusLabels,
} from "@nexo/core";
import type { TicketsClient } from "@nexo/tickets-client";
import { desc, inArray } from "drizzle-orm";
import { formatClock } from "@/components/chat/format-time";
import type { SessionUser } from "../auth/session";
import type { Conversation } from "../conversations/conversation-repository";
import { loadConversationTimeline } from "../conversations/load-conversation-timeline";
import type { AppDatabase } from "../database/open-database";
import { conversationEvents, conversations, messages, users } from "../database/schema";
import type { ConsoleDetail, ConsoleListItem, ConsoleTickets, StatusTone } from "./console-views";

export function loadConsoleList(
  database: AppDatabase,
  analyst: SessionUser,
  now: Date,
): ConsoleListItem[] {
  const rows = database.select().from(conversations).orderBy(desc(conversations.updatedAt)).all();
  const people = new Map(
    database
      .select()
      .from(users)
      .all()
      .map((user) => [user.id, user]),
  );
  const ids = rows.map((row) => row.id);
  const conversationMessages = ids.length
    ? database.select().from(messages).where(inArray(messages.conversationId, ids)).all()
    : [];

  return rows.map((conversation) => {
    const thread = conversationMessages
      .filter((message) => message.conversationId === conversation.id)
      .sort((left, right) => left.createdAt.getTime() - right.createdAt.getTime());
    const last = thread.at(-1);
    const lastReplyIndex = thread.findLastIndex((message) => message.role !== "employee");
    const employee = people.get(conversation.employeeId);
    const assignee = conversation.assigneeId ? people.get(conversation.assigneeId) : undefined;
    const isMine = conversation.status === "with_analyst" && conversation.assigneeId === analyst.id;
    return {
      id: conversation.id,
      employeeName: employee?.name ?? "Funcionário",
      status: conversation.status,
      statusLine: describeStatus(conversation, isMine, assignee?.name ?? null, now),
      preview: last ? `${last.role === "agent" ? "Nexo: " : ""}${last.content}` : "Conversa nova",
      updatedAt: conversation.updatedAt.toISOString(),
      waitingMessages:
        conversation.status === "waiting_analyst" ? thread.length - lastReplyIndex - 1 : 0,
      isForMe:
        conversation.status === "waiting_analyst" &&
        conversation.assigneeId === null &&
        conversation.handoffQueue === analyst.queue,
      isMine,
      searchText: [employee?.name, conversation.linkedTicketRef, last?.content]
        .join(" ")
        .toLowerCase(),
    };
  });
}

export async function loadConsoleDetail(
  database: AppDatabase,
  tickets: TicketsClient,
  analyst: SessionUser,
  conversation: Conversation,
): Promise<ConsoleDetail> {
  const people = new Map(
    database
      .select()
      .from(users)
      .all()
      .map((user) => [user.id, user]),
  );
  const employee = people.get(conversation.employeeId);
  const queue = queueSchema.safeParse(conversation.handoffQueue);
  const reason =
    handoffReasons.find((candidate) => candidate === conversation.handoffReason) ?? null;
  const lastEvent = database
    .select()
    .from(conversationEvents)
    .where(inArray(conversationEvents.conversationId, [conversation.id]))
    .orderBy(desc(conversationEvents.createdAt))
    .get();
  return {
    id: conversation.id,
    status: conversation.status,
    employee: { name: employee?.name ?? "Funcionário", department: employee?.department ?? "" },
    assigneeName: conversation.assigneeId
      ? (people.get(conversation.assigneeId)?.name ?? null)
      : null,
    isMine: conversation.assigneeId === analyst.id,
    handoff: {
      reason,
      queueLabel: queue.success ? labelQueue(queue.data) : null,
      summary: conversation.handoffSummary,
      confidence: conversation.handoffConfidence,
      dueAt: conversation.handoffDueAt?.toISOString() ?? null,
    },
    linkedTicketRef: conversation.linkedTicketRef,
    ...loadConversationTimeline(database, conversation.id),
    tickets: await loadEmployeeTickets(tickets, analyst, conversation),
    lastEventLabel: lastEvent
      ? `${lastEvent.detail} · ${formatClock(lastEvent.createdAt.toISOString())}`
      : null,
  };
}

async function loadEmployeeTickets(
  client: TicketsClient,
  analyst: SessionUser,
  conversation: Conversation,
): Promise<ConsoleTickets> {
  try {
    const all = await client.listTickets(
      { role: "analyst", analystId: analyst.id },
      { requesterId: conversation.employeeId },
    );
    const linked = all.find((ticket) => ticket.ref === conversation.linkedTicketRef) ?? null;
    return {
      isAvailable: true,
      linked: linked ? summarize(linked) : null,
      others: all.filter((ticket) => ticket !== linked).map(summarize),
      openCount: all.filter((ticket) => ticket.status !== "resolved").length,
      closedCount: all.filter((ticket) => ticket.status === "resolved").length,
    };
  } catch {
    return { isAvailable: false };
  }
}

function summarize(ticket: Ticket) {
  return {
    ref: ticket.ref,
    title: ticket.title,
    status: ticket.status,
    statusLabel: ticketStatusLabels[ticket.status],
    categoryLabel: labelCategory(ticket.category),
    priority: ticket.priority,
    priorityLabel: priorityLabels[ticket.priority],
    updatedAt: (ticket.resolvedAt ?? ticket.updatedAt).toISOString(),
  };
}

function describeStatus(
  conversation: Conversation,
  isMine: boolean,
  assigneeName: string | null,
  now: Date,
): { tone: StatusTone; text: string } {
  switch (conversation.status) {
    case "waiting_analyst": {
      if (conversation.handoffReason === "low_confidence") {
        const confidence = Math.round((conversation.handoffConfidence ?? 0) * 100);
        return { tone: "warning", text: `Agent pediu ajuda · confiança ${confidence}%` };
      }
      if (conversation.linkedTicketRef) {
        return { tone: "danger", text: `Transferida · ${conversation.linkedTicketRef}` };
      }
      const minutes = conversation.handoffDueAt
        ? Math.max(0, Math.round((conversation.handoffDueAt.getTime() - now.getTime()) / 60_000))
        : null;
      return {
        tone: "danger",
        text: minutes === null ? "Transferida" : `Transferida · contato em ${formatWait(minutes)}`,
      };
    }
    case "with_analyst":
      return isMine
        ? { tone: "primary", text: "Você está atendendo" }
        : { tone: "muted", text: `Com ${assigneeName ?? "um analista"}` };
    case "agent":
      return { tone: "success", text: "Agent atendendo" };
    case "closed":
      return {
        tone: "muted",
        text:
          conversation.resolution === "analyst"
            ? "Encerrada pelo analista"
            : "Resolvida pelo agent",
      };
  }
}

function formatWait(minutes: number): string {
  return minutes < 60 ? `${minutes} min` : `${Math.round(minutes / 60)} h`;
}
