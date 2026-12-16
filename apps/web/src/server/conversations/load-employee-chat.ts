import { desc, eq } from "drizzle-orm";
import type { ConversationState } from "@/conversation/chat-contract";
import type { AppDatabase } from "../database/open-database";
import { conversations, users } from "../database/schema";
import { viewConversation } from "./conversation-views";
import { type ConversationTimeline, loadConversationTimeline } from "./load-conversation-timeline";

export type EmployeeChat = ConversationTimeline & { conversation: ConversationState | null };

export function loadEmployeeChat(database: AppDatabase, employeeId: string): EmployeeChat {
  const latest = database
    .select()
    .from(conversations)
    .where(eq(conversations.employeeId, employeeId))
    .orderBy(desc(conversations.updatedAt))
    .get();
  if (!latest) {
    return { conversation: null, timeline: [], drafts: {} };
  }
  const assignee = latest.assigneeId
    ? database.select({ name: users.name }).from(users).where(eq(users.id, latest.assigneeId)).get()
    : undefined;
  return {
    conversation: viewConversation(latest, assignee?.name ?? null),
    ...loadConversationTimeline(database, latest.id),
  };
}
