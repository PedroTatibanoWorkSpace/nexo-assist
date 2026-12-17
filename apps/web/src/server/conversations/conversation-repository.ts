import { randomUUID } from "node:crypto";
import type { ConversationTurn } from "@nexo/agent";
import { and, asc, desc, eq, ne } from "drizzle-orm";
import type { AppDatabase } from "../database/open-database";
import { conversationEvents, conversations, messages } from "../database/schema";

export type Conversation = typeof conversations.$inferSelect;
export type StoredMessage = typeof messages.$inferSelect;
export type ConversationEvent = typeof conversationEvents.$inferSelect;
export type OpenConversation = Conversation & { status: Exclude<Conversation["status"], "closed"> };
type ConversationChanges = Partial<Omit<Conversation, "id" | "employeeId" | "createdAt">>;

export function createConversationRepository(database: AppDatabase) {
  return {
    findOpen(employeeId: string): OpenConversation | null {
      const row = database
        .select()
        .from(conversations)
        .where(and(eq(conversations.employeeId, employeeId), ne(conversations.status, "closed")))
        .orderBy(desc(conversations.updatedAt))
        .get();
      return row ? asOpen(row) : null;
    },

    find(conversationId: string): Conversation | null {
      return (
        database.select().from(conversations).where(eq(conversations.id, conversationId)).get() ??
        null
      );
    },

    start(employeeId: string, now: Date): OpenConversation {
      const row = database
        .insert(conversations)
        .values({ id: randomUUID(), employeeId, status: "agent", createdAt: now, updatedAt: now })
        .returning()
        .get();
      return { ...row, status: "agent" };
    },

    update(conversationId: string, changes: ConversationChanges): Conversation {
      return database
        .update(conversations)
        .set(changes)
        .where(eq(conversations.id, conversationId))
        .returning()
        .get();
    },

    appendMessage(message: Omit<StoredMessage, "id">): StoredMessage {
      return database
        .insert(messages)
        .values({ ...message, id: randomUUID() })
        .returning()
        .get();
    },

    messages(conversationId: string): StoredMessage[] {
      return database
        .select()
        .from(messages)
        .where(eq(messages.conversationId, conversationId))
        .orderBy(asc(messages.createdAt))
        .all();
    },

    history(conversationId: string): ConversationTurn[] {
      const said = this.messages(conversationId).map(({ role, content, createdAt }) => ({
        createdAt,
        turn: { role, text: content },
      }));
      const happened = this.events(conversationId).map(({ detail, createdAt }) => ({
        createdAt,
        turn: { role: "event" as const, text: detail },
      }));
      return [...said, ...happened]
        .sort((first, second) => first.createdAt.getTime() - second.createdAt.getTime())
        .map(({ turn }) => turn);
    },

    addEvent(event: Omit<ConversationEvent, "id">): ConversationEvent {
      return database.insert(conversationEvents).values(event).returning().get();
    },

    events(conversationId: string): ConversationEvent[] {
      return database
        .select()
        .from(conversationEvents)
        .where(eq(conversationEvents.conversationId, conversationId))
        .orderBy(asc(conversationEvents.createdAt), asc(conversationEvents.id))
        .all();
    },
  };
}

function asOpen(row: Conversation): OpenConversation | null {
  return row.status === "closed" ? null : { ...row, status: row.status };
}

export type ConversationRepository = ReturnType<typeof createConversationRepository>;
