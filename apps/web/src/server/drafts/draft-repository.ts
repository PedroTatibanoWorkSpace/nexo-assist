import type { DraftStore } from "@nexo/agent";
import type { DraftState } from "@nexo/core";
import { and, eq, inArray, ne } from "drizzle-orm";
import type { AppDatabase } from "../database/open-database";
import { conversationEvents, drafts } from "../database/schema";
import { type DraftPayload, draftPayloadSchema, toDraftPayload } from "./draft-payload";

export type StoredDraft = {
  id: number;
  label: string;
  conversationId: string;
  payload: DraftPayload;
  state: DraftState;
  hasBeenSubmitted: boolean;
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
        save: async (proposal) =>
          database.transaction((transaction) => {
            const row = transaction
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
            if (proposal.kind === "create") {
              supersedePendingCreates(transaction, conversationId, row.id, now());
            }
            return draftLabel(row.id);
          }),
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

    claim(id: number, now: Date): boolean {
      const claimed = database
        .update(drafts)
        .set({ status: "submitting", submittedAt: now })
        .where(and(eq(drafts.id, id), eq(drafts.status, "pending")))
        .returning({ id: drafts.id })
        .all();
      return claimed.length === 1;
    },

    release(id: number): void {
      database
        .update(drafts)
        .set({ status: "pending" })
        .where(and(eq(drafts.id, id), eq(drafts.status, "submitting")))
        .run();
    },

    confirm(id: number, ticketRef: string, now: Date): void {
      database
        .update(drafts)
        .set({ status: "confirmed", ticketRef, decidedAt: now })
        .where(and(eq(drafts.id, id), eq(drafts.status, "submitting")))
        .run();
    },

    cancel(id: number, now: Date): boolean {
      const cancelled = database
        .update(drafts)
        .set({ status: "cancelled", decidedAt: now })
        .where(and(eq(drafts.id, id), eq(drafts.status, "pending")))
        .returning({ id: drafts.id })
        .all();
      return cancelled.length === 1;
    },
  };
}

function supersedePendingCreates(
  transaction: Pick<AppDatabase, "select" | "update" | "insert">,
  conversationId: string,
  newerId: number,
  now: Date,
): void {
  const older = transaction
    .select({ id: drafts.id })
    .from(drafts)
    .where(
      and(
        eq(drafts.conversationId, conversationId),
        eq(drafts.kind, "create"),
        eq(drafts.status, "pending"),
        ne(drafts.id, newerId),
      ),
    )
    .all();
  for (const { id } of older) {
    transaction
      .update(drafts)
      .set({ status: "cancelled", decidedAt: now })
      .where(eq(drafts.id, id))
      .run();
    transaction
      .insert(conversationEvents)
      .values({
        conversationId,
        kind: "draft_cancelled",
        actorId: null,
        detail: `Rascunho ${draftLabel(id)} substituído pelo ${draftLabel(newerId)}`,
        createdAt: now,
      })
      .run();
  }
}

function toStoredDraft(row: typeof drafts.$inferSelect): StoredDraft {
  const state: DraftState =
    row.status === "confirmed" && row.ticketRef
      ? { status: "confirmed", ticketRef: row.ticketRef }
      : row.status === "cancelled"
        ? { status: "cancelled" }
        : row.status === "submitting"
          ? { status: "submitting" }
          : { status: "pending" };
  return {
    id: row.id,
    label: draftLabel(row.id),
    conversationId: row.conversationId,
    payload: draftPayloadSchema.parse(row.payload),
    state,
    hasBeenSubmitted: row.submittedAt !== null,
  };
}
