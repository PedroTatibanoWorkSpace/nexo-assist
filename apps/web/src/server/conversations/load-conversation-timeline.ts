import { inArray } from "drizzle-orm";
import type { DraftStatus, TimelineEntry } from "@/conversation/chat-contract";
import type { AppDatabase } from "../database/open-database";
import { users } from "../database/schema";
import { createDraftRepository, parseDraftLabel } from "../drafts/draft-repository";
import { createTraceRepository } from "../traces/trace-repository";
import { createConversationRepository } from "./conversation-repository";
import { type MessageAuthor, viewEvent, viewMessage } from "./conversation-views";

export type ConversationTimeline = {
  timeline: TimelineEntry[];
  drafts: Record<string, DraftStatus>;
};

export function loadConversationTimeline(
  database: AppDatabase,
  conversationId: string,
): ConversationTimeline {
  const conversations = createConversationRepository(database);
  const stored = conversations.messages(conversationId);
  const traces = createTraceRepository(database).byMessage(stored.map((message) => message.id));
  const authors = loadAuthors(
    database,
    stored.flatMap((message) => (message.authorId ? [message.authorId] : [])),
  );

  const messageEntries: TimelineEntry[] = stored.map((message) => ({
    kind: "message",
    message: viewMessage(
      message,
      traces.get(message.id) ?? null,
      message.authorId ? (authors.get(message.authorId) ?? null) : null,
    ),
  }));
  const eventEntries: TimelineEntry[] = conversations
    .events(conversationId)
    .map((event) => ({ kind: "event", event: viewEvent(event) }));
  const timeline = [...messageEntries, ...eventEntries].sort((left, right) =>
    entryTime(left).localeCompare(entryTime(right)),
  );

  const draftIds = messageEntries.flatMap((entry) =>
    entry.kind === "message"
      ? entry.message.parts.flatMap((part) => {
          const id = part.type === "draft" ? parseDraftLabel(part.draftId) : null;
          return id === null ? [] : [id];
        })
      : [],
  );
  const drafts = Object.fromEntries(
    createDraftRepository(database)
      .statuses(draftIds)
      .map((draft): [string, DraftStatus] => [
        draft.label,
        {
          label: draft.label,
          status: draft.state.status === "submitting" ? "pending" : draft.state.status,
          ticketRef: draft.state.status === "confirmed" ? draft.state.ticketRef : null,
        },
      ]),
  );
  return { timeline, drafts };
}

function loadAuthors(database: AppDatabase, ids: string[]): Map<string, MessageAuthor> {
  if (ids.length === 0) {
    return new Map();
  }
  const rows = database
    .select()
    .from(users)
    .where(inArray(users.id, [...new Set(ids)]))
    .all();
  return new Map(rows.map((user) => [user.id, { name: user.name, queue: user.queue }]));
}

function entryTime(entry: TimelineEntry): string {
  return entry.kind === "message" ? entry.message.createdAt : entry.event.createdAt;
}
