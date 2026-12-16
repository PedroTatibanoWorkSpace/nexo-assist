import { canCancelDraft, decideDraftConfirmation, type Ticket, type TicketRef } from "@nexo/core";
import {
  TicketRejectedError,
  TicketServiceUnavailableError,
  type TicketsClient,
} from "@nexo/tickets-client";
import type { ConversationEventEntry } from "@/conversation/chat-contract";
import type { SessionUser } from "../auth/session";
import { createConversationRepository } from "../conversations/conversation-repository";
import { viewEvent } from "../conversations/conversation-views";
import type { AppDatabase } from "../database/open-database";
import type { DraftPayload } from "./draft-payload";
import { createDraftRepository, parseDraftLabel, type StoredDraft } from "./draft-repository";

export type DraftDecision =
  | { status: "confirmed"; ticketRef: TicketRef; event: ConversationEventEntry | null }
  | { status: "cancelled"; event: ConversationEventEntry }
  | { status: "not_found" }
  | { status: "rejected"; message: string }
  | { status: "unavailable"; message: string };

type DraftDependencies = { database: AppDatabase; tickets: TicketsClient; now: () => Date };

const unavailableOnConfirm =
  "O sistema de chamados está instável agora. Seu rascunho ficou salvo; tente confirmar de novo em instantes.";

const eventDetail: Record<DraftPayload["kind"], (ref: string) => string> = {
  create: (ref) => `Chamado ${ref} criado`,
  update: (ref) => `Chamado ${ref} atualizado`,
  reopen: (ref) => `Chamado ${ref} reaberto`,
};

export async function confirmDraft(
  employee: SessionUser,
  draftLabel: string,
  { database, tickets, now }: DraftDependencies,
): Promise<DraftDecision> {
  const draft = findOwnDraft(database, employee, draftLabel);
  if (!draft) {
    return { status: "not_found" };
  }
  const decision = decideDraftConfirmation(draft.state);
  if (decision.outcome === "rejected") {
    return { status: "rejected", message: decision.reason };
  }
  if (decision.outcome === "already_confirmed") {
    return { status: "confirmed", ticketRef: decision.ticketRef, event: null };
  }
  const drafts = createDraftRepository(database);
  if (!drafts.claim(draft.id, now())) {
    return { status: "rejected", message: "Esse rascunho acabou de mudar. Atualize a conversa." };
  }
  let ticket: Ticket;
  try {
    ticket = await submit(tickets, employee, draft);
  } catch (error) {
    drafts.release(draft.id);
    if (error instanceof TicketServiceUnavailableError) {
      return { status: "unavailable", message: unavailableOnConfirm };
    }
    if (error instanceof TicketRejectedError) {
      return { status: "rejected", message: error.message };
    }
    throw error;
  }
  const conversations = createConversationRepository(database);
  drafts.confirm(draft.id, ticket.ref, now());
  const event = conversations.addEvent({
    conversationId: draft.conversationId,
    kind: draft.payload.kind === "create" ? "ticket_created" : "ticket_updated",
    actorId: employee.id,
    detail: eventDetail[draft.payload.kind](ticket.ref),
    createdAt: now(),
  });
  conversations.update(draft.conversationId, { linkedTicketRef: ticket.ref, updatedAt: now() });
  return { status: "confirmed", ticketRef: ticket.ref, event: viewEvent(event) };
}

export function cancelDraft(
  employee: SessionUser,
  draftLabel: string,
  { database, now }: Omit<DraftDependencies, "tickets">,
): DraftDecision {
  const draft = findOwnDraft(database, employee, draftLabel);
  if (!draft) {
    return { status: "not_found" };
  }
  if (!canCancelDraft(draft.state) || !createDraftRepository(database).cancel(draft.id, now())) {
    return { status: "rejected", message: "Esse rascunho já foi decidido." };
  }
  const event = createConversationRepository(database).addEvent({
    conversationId: draft.conversationId,
    kind: "draft_cancelled",
    actorId: employee.id,
    detail: `Rascunho ${draft.label} cancelado`,
    createdAt: now(),
  });
  return { status: "cancelled", event: viewEvent(event) };
}

function findOwnDraft(
  database: AppDatabase,
  employee: SessionUser,
  label: string,
): StoredDraft | null {
  const id = parseDraftLabel(label);
  const draft = id === null ? null : createDraftRepository(database).find(id);
  if (!draft) {
    return null;
  }
  const conversation = createConversationRepository(database).find(draft.conversationId);
  return conversation?.employeeId === employee.id ? draft : null;
}

function submit(
  tickets: TicketsClient,
  employee: SessionUser,
  draft: StoredDraft,
): Promise<Ticket> {
  const viewer = { role: "employee" as const, employeeId: employee.id };
  const idempotencyKey = `draft-${draft.id}`;
  const { payload } = draft;
  switch (payload.kind) {
    case "create":
      return tickets.createTicket(viewer, payload.ticket, idempotencyKey);
    case "update":
      return tickets.addComment(viewer, payload.ticketRef, payload.note, idempotencyKey);
    case "reopen":
      return tickets.reopenTicket(viewer, payload.ticketRef, payload.note, idempotencyKey);
  }
}
