import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    role: text("role", { enum: ["employee", "analyst"] }).notNull(),
    department: text("department").notNull(),
    operatingSystem: text("operating_system"),
    queue: text("queue", { enum: ["N1", "N2"] }),
    passwordChangedAt: timestamp("password_changed_at").notNull(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at").notNull(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const conversations = sqliteTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    employeeId: text("employee_id")
      .notNull()
      .references(() => users.id),
    status: text("status", {
      enum: ["agent", "waiting_analyst", "with_analyst", "closed"],
    }).notNull(),
    handoffReason: text("handoff_reason"),
    handoffSummary: text("handoff_summary"),
    handoffConfidence: real("handoff_confidence"),
    handoffQueue: text("handoff_queue", { enum: ["N1", "N2"] }),
    handoffDueAt: timestamp("handoff_due_at"),
    assigneeId: text("assignee_id").references(() => users.id),
    linkedTicketRef: text("linked_ticket_ref"),
    messageCount: integer("message_count").notNull().default(0),
    unclearStreak: integer("unclear_streak").notNull().default(0),
    summary: text("summary").notNull().default(""),
    resolution: text("resolution", { enum: ["agent", "analyst"] }),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("conversations_one_open_per_employee_idx")
      .on(table.employeeId)
      .where(sql`${table.status} <> 'closed'`),
    index("conversations_employee_idx").on(table.employeeId, table.status),
    index("conversations_updated_idx").on(table.updatedAt),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id),
    role: text("role", { enum: ["employee", "agent", "analyst"] }).notNull(),
    authorId: text("author_id").references(() => users.id),
    content: text("content").notNull(),
    parts: text("parts", { mode: "json" }).notNull().$type<unknown[]>(),
    createdAt: timestamp("created_at").notNull(),
  },
  (table) => [index("messages_conversation_idx").on(table.conversationId, table.createdAt)],
);

export const drafts = sqliteTable("drafts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  conversationId: text("conversation_id")
    .notNull()
    .references(() => conversations.id),
  kind: text("kind", { enum: ["create", "update", "reopen"] }).notNull(),
  payload: text("payload", { mode: "json" }).notNull().$type<unknown>(),
  status: text("status", { enum: ["pending", "submitting", "confirmed", "cancelled"] }).notNull(),
  ticketRef: text("ticket_ref"),
  createdAt: timestamp("created_at").notNull(),
  submittedAt: timestamp("submitted_at"),
  decidedAt: timestamp("decided_at"),
});

export const decisionTraces = sqliteTable(
  "decision_traces",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    messageId: text("message_id")
      .notNull()
      .references(() => messages.id),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id),
    intent: text("intent"),
    finalAction: text("final_action").notNull(),
    confidence: real("confidence"),
    costUsd: real("cost_usd").notNull(),
    latencyMs: integer("latency_ms").notNull(),
    trace: text("trace", { mode: "json" }).notNull().$type<unknown>(),
    createdAt: timestamp("created_at").notNull(),
  },
  (table) => [
    uniqueIndex("decision_traces_message_idx").on(table.messageId),
    index("decision_traces_created_idx").on(table.createdAt),
  ],
);

export const conversationEvents = sqliteTable(
  "conversation_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id),
    kind: text("kind", {
      enum: [
        "transferred",
        "assumed",
        "returned",
        "closed",
        "ticket_created",
        "ticket_updated",
        "draft_cancelled",
      ],
    }).notNull(),
    actorId: text("actor_id").references(() => users.id),
    detail: text("detail").notNull(),
    createdAt: timestamp("created_at").notNull(),
  },
  (table) => [
    index("conversation_events_conversation_idx").on(table.conversationId, table.createdAt),
  ],
);

export const rateLimitBuckets = sqliteTable("rate_limit_buckets", {
  key: text("key").primaryKey(),
  tokens: real("tokens").notNull(),
  refilledAt: timestamp("refilled_at").notNull(),
});
