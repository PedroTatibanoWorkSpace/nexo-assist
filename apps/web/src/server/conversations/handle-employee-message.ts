import { handOffWithoutModel, type ResolvedModel, runTurn } from "@nexo/agent";
import { type DecisionTrace, evaluateGates, routeHandoff } from "@nexo/core";
import type { TicketsClient } from "@nexo/tickets-client";
import type { ChatMessage, ChatStreamEvent } from "@/conversation/chat-contract";
import type { SessionUser } from "../auth/session";
import type { AppDatabase } from "../database/open-database";
import { createDraftRepository } from "../drafts/draft-repository";
import { publishConversationChange } from "../realtime/conversation-bus";
import { createTraceRepository } from "../traces/trace-repository";
import { type Conversation, createConversationRepository } from "./conversation-repository";
import { viewConversation, viewMessage } from "./conversation-views";
import { runInEmployeeQueue } from "./employee-queue";
import { type HandoffRequest, handOffConversation } from "./hand-off-conversation";
import { startOfLocalDay } from "./local-day";

export type ChatDependencies = {
  database: AppDatabase;
  model: ResolvedModel;
  tickets: TicketsClient;
  dailyBudgetUsd: number;
  now: () => Date;
};

export function handleEmployeeMessage(
  employee: SessionUser,
  text: string,
  dependencies: ChatDependencies,
  emitToEmployee: (event: ChatStreamEvent) => void,
): Promise<void> {
  return runInEmployeeQueue(employee.id, () =>
    handleInQueue(employee, text, dependencies, emitToEmployee),
  );
}

async function handleInQueue(
  employee: SessionUser,
  text: string,
  dependencies: ChatDependencies,
  emitToEmployee: (event: ChatStreamEvent) => void,
): Promise<void> {
  const emit = (event: ChatStreamEvent) => {
    emitToEmployee(event);
    if (event.type === "accepted" || event.type === "done") {
      publishConversationChange({
        conversationId: event.type === "done" ? event.conversation.id : conversation.id,
        employeeId: employee.id,
      });
    }
  };
  const { database, now } = dependencies;
  const conversations = createConversationRepository(database);
  const traces = createTraceRepository(database);
  const openConversation =
    conversations.findOpen(employee.id) ?? conversations.start(employee.id, now());
  let conversation: Conversation = openConversation;
  const gate = evaluateGates({
    status: openConversation.status,
    messagesSent: openConversation.messageCount,
    text,
  });
  if (gate.outcome === "refuse") {
    emit({ type: "rejected", reason: gate.message });
    return;
  }

  const history = conversations.history(conversation.id);
  const employeeMessage = conversations.appendMessage({
    conversationId: conversation.id,
    role: "employee",
    authorId: employee.id,
    content: text.trim(),
    parts: [],
    createdAt: now(),
  });
  emit({
    type: "accepted",
    message: viewMessage(employeeMessage, null, { name: employee.name, queue: null }),
  });

  if (gate.outcome === "hold") {
    conversation = conversations.update(conversation.id, {
      messageCount: conversation.messageCount + 1,
      updatedAt: now(),
    });
    emit({ type: "done", message: null, conversation: viewConversation(conversation) });
    return;
  }

  const reply = (content: string, parts: ChatMessage["parts"], trace: DecisionTrace) => {
    const message = conversations.appendMessage({
      conversationId: conversation.id,
      role: "agent",
      authorId: null,
      content,
      parts,
      createdAt: now(),
    });
    traces.save(message.id, conversation.id, trace, now());
    return viewMessage(message, trace);
  };
  const transfer = async (current: Conversation, handoff: HandoffRequest) =>
    handOffConversation(conversations, dependencies.tickets, current, handoff, now());

  const isOverBudget = traces.spentSince(startOfLocalDay(now())) >= dependencies.dailyBudgetUsd;
  if (gate.outcome === "hand_off" || isOverBudget) {
    const reason = gate.outcome === "hand_off" ? "message_limit" : "budget_exceeded";
    const queue = routeHandoff({ category: null, priority: null });
    const { text: content, trace } = handOffWithoutModel({
      reason,
      queue,
      lead:
        gate.outcome === "hand_off"
          ? gate.message
          : "O assistente atingiu o limite de uso de hoje.",
      rules: gate.outcome === "hand_off" ? [{ rule: gate.rule, detail: gate.message }] : [],
    });
    const message = reply(content, [], trace);
    conversation = await transfer(
      conversations.update(conversation.id, { messageCount: conversation.messageCount + 1 }),
      { reason, queue, summary: conversation.summary || text, confidence: null, ticketRef: null },
    );
    emit({ type: "done", message, conversation: viewConversation(conversation) });
    return;
  }

  const result = await runTurn({
    requester: employee,
    message: text.trim(),
    history,
    summary: conversation.summary,
    consecutiveUnclearTurns: conversation.unclearStreak,
    model: dependencies.model.model,
    profile: dependencies.model.profile,
    tickets: dependencies.tickets,
    drafts: createDraftRepository(database).storeFor(conversation.id, now),
    now,
    onEvent: emit,
  });
  const message = reply(result.text, result.parts, result.trace);
  const consultedRef = result.parts.find((part) => part.type === "ticket_card")?.ticket.ref;
  conversation = conversations.update(conversation.id, {
    summary: result.conversationSummary,
    unclearStreak: result.isUnclear ? conversation.unclearStreak + 1 : 0,
    messageCount: conversation.messageCount + 1,
    linkedTicketRef: consultedRef ?? conversation.linkedTicketRef,
    updatedAt: now(),
  });
  if (result.handoff) {
    conversation = await transfer(conversation, result.handoff);
  }
  emit({ type: "done", message, conversation: viewConversation(conversation) });
}
