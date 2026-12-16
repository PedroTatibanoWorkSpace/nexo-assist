import { prioritySchema, ticketStatusSchema } from "@nexo/core";
import { z } from "zod";

const isoDate = z.iso.datetime();

const ticketSummarySchema = z.object({
  ref: z.string(),
  title: z.string(),
  status: ticketStatusSchema,
  statusLabel: z.string(),
  categoryLabel: z.string(),
  priority: prioritySchema,
  priorityLabel: z.string(),
  updatedAt: isoDate,
});
export type TicketSummary = z.infer<typeof ticketSummarySchema>;

const deadlineSchema = z.object({
  dueAt: isoDate,
  isOverdue: z.boolean(),
  responseTime: z.string(),
});

const draftSnapshotSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("create"),
    title: z.string(),
    description: z.string(),
    typeLabel: z.string(),
    categoryLabel: z.string(),
    priority: prioritySchema,
    priorityLabel: z.string(),
    priorityReason: z.string(),
    affectedLabel: z.string(),
    dueAt: isoDate,
    responseTime: z.string(),
    assumptions: z.array(z.string()),
  }),
  z.object({
    kind: z.enum(["update", "reopen"]),
    ticketRef: z.string(),
    ticketTitle: z.string(),
    note: z.string(),
  }),
]);
export type DraftSnapshot = z.infer<typeof draftSnapshotSchema>;

export const messagePartSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("options"),
    question: z.string().nullable(),
    options: z.array(z.string()),
  }),
  z.object({
    type: z.literal("ticket_choice"),
    question: z.string().nullable(),
    tickets: z.array(ticketSummarySchema),
  }),
  z.object({
    type: z.literal("ticket_card"),
    ticket: ticketSummarySchema.extend({
      description: z.string(),
      createdAt: isoDate,
      deadline: deadlineSchema.nullable(),
    }),
  }),
  z.object({ type: z.literal("draft"), draftId: z.string(), draft: draftSnapshotSchema }),
  z.object({
    type: z.literal("articles"),
    articles: z.array(z.object({ slug: z.string(), title: z.string() })),
  }),
]);
export type MessagePart = z.infer<typeof messagePartSchema>;
