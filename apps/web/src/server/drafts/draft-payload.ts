import type { DraftProposal } from "@nexo/agent";
import {
  impactSchema,
  prioritySchema,
  queueSchema,
  ticketCategorySchema,
  ticketTypeSchema,
} from "@nexo/core";
import { z } from "zod";

export const draftPayloadSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("create"),
    ticket: z.object({
      type: ticketTypeSchema,
      category: ticketCategorySchema,
      priority: prioritySchema,
      title: z.string(),
      description: z.string(),
      affected: impactSchema,
      queue: queueSchema,
    }),
  }),
  z.object({
    kind: z.enum(["update", "reopen"]),
    ticketRef: z.string(),
    ticketTitle: z.string(),
    note: z.string(),
  }),
]);
export type DraftPayload = z.infer<typeof draftPayloadSchema>;

export function toDraftPayload(proposal: DraftProposal): DraftPayload {
  if (proposal.kind !== "create") {
    return proposal;
  }
  const { type, category, priority, title, description, affected, queue } = proposal.ticket;
  return {
    kind: "create",
    ticket: { type, category, priority, title, description, affected, queue },
  };
}
