import { messagePartSchema } from "@nexo/agent/message-parts";
import { decisionTraceSchema, toolStepSchema } from "@nexo/core";
import { z } from "zod";

const isoDate = z.iso.datetime();

const chatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(["employee", "agent", "analyst"]),
  content: z.string(),
  parts: z.array(messagePartSchema),
  createdAt: isoDate,
  authorName: z.string().nullable(),
  authorQueue: z.string().nullable(),
  trace: decisionTraceSchema.nullable(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

const conversationEventSchema = z.object({
  id: z.number(),
  kind: z.enum([
    "transferred",
    "assumed",
    "returned",
    "closed",
    "ticket_created",
    "ticket_updated",
    "draft_cancelled",
  ]),
  detail: z.string(),
  createdAt: isoDate,
});
export type ConversationEventEntry = z.infer<typeof conversationEventSchema>;

const conversationStateSchema = z.object({
  id: z.string(),
  status: z.enum(["agent", "waiting_analyst", "with_analyst", "closed"]),
  messageCount: z.number(),
  messageLimit: z.number(),
  handoffDueAt: isoDate.nullable(),
  assigneeName: z.string().nullable(),
});
export type ConversationState = z.infer<typeof conversationStateSchema>;

const draftStateSchema = z.object({
  label: z.string(),
  status: z.enum(["pending", "confirmed", "cancelled"]),
  ticketRef: z.string().nullable(),
});
export type DraftStatus = z.infer<typeof draftStateSchema>;

const timelineEntrySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("message"), message: chatMessageSchema }),
  z.object({ kind: z.literal("event"), event: conversationEventSchema }),
]);
export type TimelineEntry = z.infer<typeof timelineEntrySchema>;

export const employeeChatSchema = z.object({
  conversation: conversationStateSchema.nullable(),
  timeline: z.array(timelineEntrySchema),
  drafts: z.record(z.string(), draftStateSchema),
});

export const chatStreamEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("accepted"), message: chatMessageSchema }),
  z.object({ type: z.literal("step"), step: toolStepSchema }),
  z.object({ type: z.literal("part"), part: messagePartSchema }),
  z.object({ type: z.literal("text"), delta: z.string() }),
  z.object({
    type: z.literal("done"),
    message: chatMessageSchema.nullable(),
    conversation: conversationStateSchema,
  }),
  z.object({ type: z.literal("rejected"), reason: z.string() }),
]);
export type ChatStreamEvent = z.infer<typeof chatStreamEventSchema>;

export const draftDecisionSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("confirmed"),
    ticketRef: z.string(),
    event: conversationEventSchema.nullable(),
  }),
  z.object({ status: z.literal("cancelled"), event: conversationEventSchema }),
  z.object({ status: z.literal("not_found") }),
  z.object({ status: z.literal("rejected"), message: z.string() }),
  z.object({ status: z.literal("unavailable"), message: z.string() }),
]);
