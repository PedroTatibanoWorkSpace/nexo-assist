import {
  type ConversationEvent as CoreEvent,
  canTransitionConversation,
  transitionConversation,
} from "@nexo/core";
import type { SessionUser } from "../auth/session";
import { createConversationRepository } from "../conversations/conversation-repository";
import type { AppDatabase } from "../database/open-database";
import { publishConversationChange } from "../realtime/conversation-bus";

export type ConsoleAction = "assume" | "return" | "close";
export type ConsoleOutcome = { status: "done" } | { status: "rejected"; message: string };

const eventKinds = { assume: "assumed", return: "returned", close: "closed" } as const;
const transitions: Record<ConsoleAction, CoreEvent> = {
  assume: "assume",
  return: "return",
  close: "close",
};

export function applyConsoleAction(
  analyst: SessionUser,
  conversationId: string,
  action: ConsoleAction,
  database: AppDatabase,
  now: Date,
): ConsoleOutcome {
  const conversations = createConversationRepository(database);
  const conversation = conversations.find(conversationId);
  if (!conversation) {
    return { status: "rejected", message: "Conversa não encontrada." };
  }
  if (!canTransitionConversation(conversation.status, transitions[action])) {
    return { status: "rejected", message: "A conversa mudou de estado. Atualize a lista." };
  }
  const isTakenByColleague =
    conversation.status === "with_analyst" && conversation.assigneeId !== analyst.id;
  if (action !== "assume" && isTakenByColleague) {
    return { status: "rejected", message: "Só quem está atendendo devolve ou encerra a conversa." };
  }
  conversations.update(conversationId, {
    status: transitionConversation(conversation.status, transitions[action]),
    assigneeId:
      action === "assume" ? analyst.id : action === "return" ? null : conversation.assigneeId,
    resolution: action === "close" ? "analyst" : conversation.resolution,
    messageCount: action === "return" ? 0 : conversation.messageCount,
    unclearStreak: 0,
    updatedAt: now,
  });
  conversations.addEvent({
    conversationId,
    kind: eventKinds[action],
    actorId: analyst.id,
    detail: describeAction(action, analyst.name),
    createdAt: now,
  });
  publishConversationChange({ conversationId, employeeId: conversation.employeeId });
  return { status: "done" };
}

export function sendAnalystMessage(
  analyst: SessionUser,
  conversationId: string,
  text: string,
  database: AppDatabase,
  now: Date,
): ConsoleOutcome {
  const conversations = createConversationRepository(database);
  const conversation = conversations.find(conversationId);
  if (conversation?.status !== "with_analyst" || conversation.assigneeId !== analyst.id) {
    return { status: "rejected", message: "Assuma o atendimento para responder." };
  }
  const content = text.trim();
  if (content === "" || content.length > 2000) {
    return { status: "rejected", message: "Escreva uma mensagem de até 2000 caracteres." };
  }
  conversations.appendMessage({
    conversationId,
    role: "analyst",
    authorId: analyst.id,
    content,
    parts: [],
    createdAt: now,
  });
  conversations.update(conversationId, { updatedAt: now });
  publishConversationChange({ conversationId, employeeId: conversation.employeeId });
  return { status: "done" };
}

function describeAction(action: ConsoleAction, analystName: string): string {
  switch (action) {
    case "assume":
      return `${analystName} assumiu · agent pausado`;
    case "return":
      return `${analystName} devolveu ao agent`;
    case "close":
      return `Atendimento encerrado por ${analystName}`;
  }
}
