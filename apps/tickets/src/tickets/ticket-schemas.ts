import { z } from "@hono/zod-openapi";
import {
  impactSchema,
  prioritySchema,
  queueSchema,
  ticketCategorySchema,
  ticketRefPattern,
  ticketRefSchema,
  ticketStatusSchema,
  ticketTypeSchema,
} from "@nexo/core";

const isoDate = z.iso.datetime();

export const ticketResponseSchema = z
  .object({
    ref: ticketRefSchema,
    type: ticketTypeSchema,
    category: ticketCategorySchema,
    priority: prioritySchema,
    status: ticketStatusSchema,
    title: z.string(),
    description: z.string(),
    affected: impactSchema,
    requesterId: z.string(),
    queue: queueSchema,
    assignee: z.string().nullable(),
    createdAt: isoDate,
    updatedAt: isoDate,
    lastResponseAt: isoDate.nullable(),
    resolvedAt: isoDate.nullable(),
  })
  .openapi("Ticket");

export const ticketEventResponseSchema = z
  .object({
    kind: z.enum(["created", "comment", "transferred", "reopened", "status_changed"]),
    author: z.string(),
    body: z.string(),
    createdAt: isoDate,
  })
  .openapi("TicketEvent");

export const ticketRefParamSchema = z.object({
  ref: z
    .string()
    .regex(ticketRefPattern)
    .openapi({ param: { name: "ref", in: "path" }, example: "INC-20311" }),
});

export const listTicketsQuerySchema = z.object({
  status: z.enum(["open", "resolved", "all"]).default("all"),
  requesterId: z.string().optional(),
});

export const createTicketBodySchema = z
  .object({
    type: ticketTypeSchema,
    category: ticketCategorySchema,
    priority: prioritySchema,
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10).max(2000),
    affected: impactSchema,
    queue: queueSchema,
  })
  .openapi("CreateTicket");

export const commentBodySchema = z
  .object({ body: z.string().trim().min(1).max(2000) })
  .openapi("TicketComment");

export const reopenBodySchema = z
  .object({ reason: z.string().trim().min(1).max(2000) })
  .openapi("ReopenTicket");

export const transferBodySchema = z
  .object({ queue: queueSchema.optional(), summary: z.string().trim().min(1).max(2000) })
  .openapi("TransferTicket");
