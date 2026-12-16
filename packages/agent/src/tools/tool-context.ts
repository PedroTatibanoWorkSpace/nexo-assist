import type { Ticket, TicketDraft, TicketRef } from "@nexo/core";
import type { TicketsClient } from "@nexo/tickets-client";
import type { TurnRecorder } from "../turn/turn-recorder";

export type Requester = {
  id: string;
  name: string;
  department: string;
  operatingSystem: string | null;
};

export type DraftProposal =
  | { kind: "create"; ticket: TicketDraft }
  | { kind: "update" | "reopen"; ticketRef: TicketRef; ticketTitle: string; note: string };

export type DraftStore = {
  save(proposal: DraftProposal): Promise<string>;
};

export type ToolContext = {
  requester: Requester;
  tickets: TicketsClient;
  drafts: DraftStore;
  now: () => Date;
  recorder: TurnRecorder;
  seenTickets: Map<TicketRef, Ticket>;
};
