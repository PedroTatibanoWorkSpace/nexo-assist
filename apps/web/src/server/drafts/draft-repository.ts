import type { DraftStore } from "@nexo/agent";
import type { DraftState } from "@nexo/core";
import { eq, inArray } from "drizzle-orm";
import type { AppDatabase } from "../database/open-database";
import { drafts } from "../database/schema";
import { type DraftPayload, draftPayloadSchema, toDraftPayload } from "./draft-payload";

export type StoredDraft = {
  id: number;
  label: string;
  conversationId: string;
  payload: DraftPayload;
  state: DraftState;
};

function draftLabel(id: number): string {
  return `D-${id}`;
}

export function parseDraftLabel(label: string): number | null {
  const match = /^D-(\d+)$/.exec(label);
  return match?.[1] ? Number(match[1]) : null;
}

export function createDraftRepository(database: AppDatabase) {
  return {
    storeFor(conversationId: string, now: () => Date): DraftStore {
      return {
        save: async (proposal) => {
          const row = database
            .insert(drafts)
            .values({
              conversationId,
              kind: proposal.kind,
              payload: toDraftPayload(proposal),
              status: "pending",
              createdAt: now(),
            })
            .returning({ id: drafts.id })
            .get();
          return draftLabel(row.id);
        },
      };
    },

    find(id: number): StoredDraft | null {
      const row = database.select().from(drafts).where(eq(drafts.id, id)).get();
      return row ? toStoredDraft(row) : null;
    },

    statuses(ids: number[]): StoredDraft[] {
      if (ids.length === 0) {
        return [];
      }
      return database.select().from(drafts).where(inArray(drafts.id, ids)).all().map(toStoredDraft);
    },

    confirm(id: number, ticketRef: string, now: Date): void {
      database
        .update(drafts)
        .set({ status: "confirmed", ticketRef, decidedAt: now })
        .where(eq(drafts.id, id))
        .run();
    },

    cancel(id: number, now: Date): void {
      database
        .update(drafts)
        .set({ status: "cancelled", decidedAt: now })
        .where(eq(drafts.id, id))
        .run();
    },
  };
}

function toStoredDraft(row: typeof drafts.$inferSelect): StoredDraft {
  const state: DraftState =
    row.status === "confirmed" && row.ticketRef
      ? { status: "confirmed", ticketRef: row.ticketRef }
      : row.status === "cancelled"
        ? { status: "cancelled" }
        : { status: "pending" };
  return {
    id: row.id,
    label: draftLabel(row.id),
    conversationId: row.conversationId,
    payload: draftPayloadSchema.parse(row.payload),
    state,
  };
}
