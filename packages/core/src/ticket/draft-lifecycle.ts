import type { TicketRef } from "./ticket";

export type DraftKind = "create" | "update" | "reopen";

export type DraftState =
  | { status: "pending" }
  | { status: "submitting" }
  | { status: "confirmed"; ticketRef: TicketRef }
  | { status: "cancelled" };

export type DraftConfirmation =
  | { outcome: "submit" }
  | { outcome: "already_confirmed"; ticketRef: TicketRef }
  | { outcome: "rejected"; reason: string };

export function decideDraftConfirmation(draft: DraftState): DraftConfirmation {
  switch (draft.status) {
    case "pending":
      return { outcome: "submit" };
    case "submitting":
      return { outcome: "rejected", reason: "A confirmação deste rascunho já está em andamento." };
    case "confirmed":
      return { outcome: "already_confirmed", ticketRef: draft.ticketRef };
    case "cancelled":
      return { outcome: "rejected", reason: "O rascunho foi cancelado." };
  }
}

export function canCancelDraft(draft: DraftState): boolean {
  return draft.status === "pending";
}
