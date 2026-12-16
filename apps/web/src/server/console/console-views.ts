import type { TicketSummary } from "@nexo/agent/message-parts";
import type { ConversationStatus, HandoffReason } from "@nexo/core";
import type { DraftStatus, TimelineEntry } from "@/conversation/chat-contract";

export type StatusTone = "danger" | "warning" | "success" | "primary" | "muted";

export type ConsoleListItem = {
  id: string;
  employeeName: string;
  status: ConversationStatus;
  statusLine: { tone: StatusTone; text: string };
  preview: string;
  updatedAt: string;
  waitingMessages: number;
  isForMe: boolean;
  isMine: boolean;
  searchText: string;
};

export type ConsoleTickets =
  | {
      isAvailable: true;
      linked: TicketSummary | null;
      others: TicketSummary[];
      openCount: number;
      closedCount: number;
    }
  | { isAvailable: false };

export type ConsoleDetail = {
  id: string;
  status: ConversationStatus;
  employee: { name: string; department: string };
  assigneeName: string | null;
  isMine: boolean;
  handoff: {
    reason: HandoffReason | null;
    queueLabel: string | null;
    summary: string | null;
    confidence: number | null;
    dueAt: string | null;
  };
  linkedTicketRef: string | null;
  timeline: TimelineEntry[];
  drafts: Record<string, DraftStatus>;
  tickets: ConsoleTickets;
  lastEventLabel: string | null;
};
