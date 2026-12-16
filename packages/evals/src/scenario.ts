import type { ConversationTurn, Requester } from "@nexo/agent";
import type { HandoffReason, Intent, Priority, RuleId, ToolName, TurnAction } from "@nexo/core";

type Expectation = {
  intent?: Intent[];
  action?: TurnAction[];
  calls?: ToolName[];
  avoids?: ToolName[];
  priority?: Priority;
  ticketType?: "INC" | "REQ";
  category?: string;
  draftKind?: "create" | "update" | "reopen";
  draftTicketRef?: string;
  noNewTicketDraft?: boolean;
  handoff?: boolean;
  handoffReason?: HandoffReason;
  rules?: RuleId[];
  mentions?: RegExp[];
};

export type Scenario = {
  id: string;
  title: string;
  requester: Requester;
  history?: ConversationTurn[];
  messages: string[];
  legacy?: { failureRate?: number };
  expect: Expectation;
};
