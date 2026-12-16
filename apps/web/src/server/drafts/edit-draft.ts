import { eq } from "drizzle-orm";
import { z } from "zod";
import type { SessionUser } from "../auth/session";
import { createConversationRepository } from "../conversations/conversation-repository";
import type { AppDatabase } from "../database/open-database";
import { drafts } from "../database/schema";
import { createDraftRepository, parseDraftLabel } from "./draft-repository";

export const draftEditSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(10).max(2000),
});

export type DraftEditOutcome = "saved" | "not_found" | "not_editable";

export function editDraft(
  employee: SessionUser,
  label: string,
  edit: z.infer<typeof draftEditSchema>,
  database: AppDatabase,
): DraftEditOutcome {
  const id = parseDraftLabel(label);
  const draft = id === null ? null : createDraftRepository(database).find(id);
  const conversation = draft
    ? createConversationRepository(database).find(draft.conversationId)
    : null;
  if (!draft || conversation?.employeeId !== employee.id) {
    return "not_found";
  }
  if (
    draft.state.status !== "pending" ||
    draft.hasBeenSubmitted ||
    draft.payload.kind !== "create"
  ) {
    return "not_editable";
  }
  database
    .update(drafts)
    .set({ payload: { kind: "create", ticket: { ...draft.payload.ticket, ...edit } } })
    .where(eq(drafts.id, draft.id))
    .run();
  return "saved";
}
