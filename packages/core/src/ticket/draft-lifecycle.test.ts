import { describe, expect, it } from "vitest";
import { canCancelDraft, decideDraftConfirmation } from "./draft-lifecycle";

describe("R2 confirmation before creating or updating", () => {
  it("submits a pending draft once the employee confirms", () => {
    expect(decideDraftConfirmation({ status: "pending" })).toEqual({ outcome: "submit" });
  });

  it("returns the existing ticket when the same draft is confirmed twice", () => {
    expect(decideDraftConfirmation({ status: "confirmed", ticketRef: "INC-20517" })).toEqual({
      outcome: "already_confirmed",
      ticketRef: "INC-20517",
    });
  });

  it("does not submit a draft twice while the first confirmation is running", () => {
    expect(decideDraftConfirmation({ status: "submitting" })).toMatchObject({
      outcome: "rejected",
    });
    expect(canCancelDraft({ status: "submitting" })).toBe(false);
  });

  it("never submits a cancelled draft", () => {
    expect(decideDraftConfirmation({ status: "cancelled" })).toMatchObject({ outcome: "rejected" });
  });

  it("only cancels drafts that are still pending", () => {
    expect(canCancelDraft({ status: "pending" })).toBe(true);
    expect(canCancelDraft({ status: "confirmed", ticketRef: "INC-20517" })).toBe(false);
    expect(canCancelDraft({ status: "cancelled" })).toBe(false);
  });
});
