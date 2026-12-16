import { describe, expect, it } from "vitest";
import { buildTriage } from "../testing/build-triage";
import { type ResponseEvidence, reviewResponse } from "./review-response";

const context = { openTicketCount: 1, consecutiveUnclearTurns: 0 };
const evidence: ResponseEvidence = {
  availableTools: ["listMyTickets", "getMyTicket", "computeDeadline"],
  calledTools: ["getMyTicket", "computeDeadline"],
  overdueTicketRefs: [],
  draftPriority: null,
  requestedHandoff: null,
};
const status = buildTriage({ intent: "ticket_status", ticketRef: "INC-20311" });

describe("R5b critical cases", () => {
  it("transfers right away when the draft is critical", () => {
    const review = reviewResponse(status, context, { ...evidence, draftPriority: "critical" });
    expect(review).toMatchObject({
      handoff: { kind: "transfer", reason: "critical" },
      rules: [{ rule: "R5b" }],
    });
  });
});

describe("R5c overdue tickets", () => {
  it("offers an analyst when a ticket in the answer is overdue", () => {
    const review = reviewResponse(status, context, {
      ...evidence,
      overdueTicketRefs: ["INC-20311"],
    });
    expect(review).toMatchObject({
      handoff: { kind: "offer", reason: "overdue" },
      rules: [{ rule: "R5c", detail: "INC-20311 passou do prazo: ofereceu um analista." }],
    });
  });
});

describe("R5d response that ignores the request", () => {
  it("lowers confidence when the responder answers without using any tool", () => {
    const review = reviewResponse(
      buildTriage({ intent: "question", selfConfidence: 0.8 }),
      context,
      {
        ...evidence,
        availableTools: ["searchHelpCenter"],
        calledTools: [],
      },
    );
    expect(review).toMatchObject({
      confidence: { score: 0.55, isBelowThreshold: true },
      handoff: { kind: "transfer", reason: "low_confidence" },
      rules: [{ rule: "R5d" }],
    });
  });

  it("does not penalize small talk, which has no tools", () => {
    const review = reviewResponse(buildTriage({ intent: "smalltalk" }), context, {
      ...evidence,
      availableTools: [],
      calledTools: [],
    });
    expect(review).toMatchObject({ handoff: { kind: "none" }, rules: [] });
  });
});

describe("R5a transfer requested during the answer", () => {
  it("transfers when the responder hands off at the employee's request", () => {
    const review = reviewResponse(status, context, {
      ...evidence,
      requestedHandoff: "employee_request",
    });
    expect(review).toMatchObject({
      handoff: { kind: "transfer", reason: "employee_request" },
      rules: [{ rule: "R5a" }],
    });
  });
});
