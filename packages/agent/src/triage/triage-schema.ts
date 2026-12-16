import { intents, policy, ticketCategorySchema, ticketTypeSchema } from "@nexo/core";
import { z } from "zod";

export const triageOutputSchema = z.object({
  intent: z.enum(intents),
  ticketRef: z.string().nullable(),
  category: ticketCategorySchema.nullable(),
  type: ticketTypeSchema.nullable(),
  affected: z.enum(["individual", "team", "company", "unknown"]).nullable(),
  blocksWork: z.boolean().nullable(),
  hasWorkaround: z.boolean().nullable(),
  sameDayCommitment: z.string().nullable(),
  outOfScopeArea: z.enum([...policy.outOfScopeAreas.map((area) => area.id), "other"]).nullable(),
  selfConfidence: z.number(),
  rationale: z.string(),
  conversationSummary: z.string(),
});
export type TriageOutput = z.infer<typeof triageOutputSchema>;
