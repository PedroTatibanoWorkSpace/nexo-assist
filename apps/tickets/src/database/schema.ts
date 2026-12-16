import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const timestamp = (name: string) => integer(name, { mode: "timestamp_ms" });

export const tickets = sqliteTable(
  "tickets",
  {
    ref: text("ref").primaryKey(),
    type: text("type", { enum: ["INC", "REQ"] }).notNull(),
    category: text("category").notNull(),
    priority: text("priority", { enum: ["critical", "high", "medium", "low"] }).notNull(),
    status: text("status", {
      enum: ["new", "waiting_analyst", "in_progress", "approved", "resolved"],
    }).notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    affected: text("affected", { enum: ["individual", "team", "company"] }).notNull(),
    requesterId: text("requester_id").notNull(),
    queue: text("queue").notNull(),
    assignee: text("assignee"),
    createdAt: timestamp("created_at").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
    lastResponseAt: timestamp("last_response_at"),
    resolvedAt: timestamp("resolved_at"),
  },
  (table) => [index("tickets_requester_idx").on(table.requesterId, table.status)],
);

export const ticketEvents = sqliteTable(
  "ticket_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    ticketRef: text("ticket_ref")
      .notNull()
      .references(() => tickets.ref),
    kind: text("kind", {
      enum: ["created", "comment", "transferred", "reopened", "status_changed"],
    }).notNull(),
    author: text("author").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").notNull(),
  },
  (table) => [index("ticket_events_ticket_idx").on(table.ticketRef)],
);

export const refSequences = sqliteTable("ref_sequences", {
  type: text("type", { enum: ["INC", "REQ"] }).primaryKey(),
  nextValue: integer("next_value").notNull(),
});

export const articles = sqliteTable(
  "articles",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    keywords: text("keywords").notNull(),
    updatedAt: timestamp("updated_at").notNull(),
  },
  (table) => [uniqueIndex("articles_slug_idx").on(table.slug)],
);

export const idempotencyKeys = sqliteTable("idempotency_keys", {
  key: text("key").primaryKey(),
  actor: text("actor").notNull(),
  requestHash: text("request_hash").notNull(),
  status: text("status", { enum: ["in_progress", "completed"] }).notNull(),
  responseStatus: integer("response_status"),
  responseBody: text("response_body"),
  createdAt: timestamp("created_at").notNull(),
});
