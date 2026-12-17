import { describe, expect, it } from "vitest";
import { buildTriage } from "../testing/build-triage";
import { planTurn } from "./plan-turn";

const context = { openTicketCount: 3, consecutiveUnclearTurns: 0 };

describe("R7 out of scope", () => {
  it("redirects without giving the responder any tool", () => {
    const plan = planTurn(buildTriage({ intent: "out_of_scope", outOfScopeArea: "hr" }), context);
    expect(plan).toMatchObject({
      action: "redirect",
      message: expect.stringContaining("RH"),
      rules: [{ rule: "R7" }],
    });
  });

  it("falls back to a generic redirect when the area is unknown", () => {
    const plan = planTurn(buildTriage({ intent: "out_of_scope" }), context);
    expect(plan).toMatchObject({
      action: "redirect",
      message: expect.stringContaining("não é de TI"),
    });
  });
});

describe("R5a transfer on request", () => {
  it("transfers when the employee asks for an analyst", () => {
    expect(planTurn(buildTriage({ intent: "talk_to_human" }), context)).toMatchObject({
      action: "handoff",
      reason: "employee_request",
      rules: [{ rule: "R5a" }],
    });
  });
});

describe("R5d transfer on low confidence", () => {
  it("transfers when confidence falls below the threshold", () => {
    const plan = planTurn(buildTriage({ intent: "new_ticket", selfConfidence: 0.4 }), context);
    expect(plan).toMatchObject({
      action: "handoff",
      reason: "low_confidence",
      rules: [{ rule: "R5d", detail: "Confiança 40% abaixo do limiar de 60%." }],
    });
  });

  it("does not transfer a new ticket just because fields are still missing", () => {
    const plan = planTurn(buildTriage({ intent: "new_ticket", selfConfidence: 0.65 }), context);
    expect(plan).toMatchObject({ action: "respond", confidence: { score: 0.65 } });
  });

  it("asks one clarifying question before giving up on an unclear message", () => {
    const unclear = buildTriage({ intent: "unclear", selfConfidence: 0.4 });
    expect(planTurn(unclear, context)).toMatchObject({ action: "respond", tools: ["askOptions"] });
    expect(planTurn(unclear, { ...context, consecutiveUnclearTurns: 1 })).toMatchObject({
      action: "handoff",
      reason: "low_confidence",
    });
  });

  it("penalizes a vague reference when the employee has several open tickets", () => {
    const vague = buildTriage({ intent: "ticket_status", selfConfidence: 0.9 });
    expect(planTurn(vague, context).confidence.score).toBe(0.8);
    expect(planTurn(vague, { ...context, openTicketCount: 1 }).confidence.score).toBe(0.9);
    expect(planTurn({ ...vague, ticketRef: "INC-20311" }, context).confidence.score).toBe(0.9);
  });
});

describe("least privilege per intent", () => {
  it("gives a question only read tools", () => {
    expect(planTurn(buildTriage({ intent: "question" }), context)).toMatchObject({
      action: "respond",
      tools: [
        "searchHelpCenter",
        "listMyTickets",
        "askOptions",
        "declineRequest",
        "requestHandoff",
      ],
    });
  });

  it("only lets a new ticket intent propose a draft", () => {
    const plans = (["question", "ticket_status", "add_info", "smalltalk"] as const).map((intent) =>
      planTurn(buildTriage({ intent }), context),
    );
    for (const plan of plans) {
      expect(plan.action === "respond" && plan.tools).not.toContain("proposeTicketDraft");
    }
  });

  it("gives small talk no tools at all", () => {
    expect(planTurn(buildTriage({ intent: "smalltalk" }), context)).toMatchObject({ tools: [] });
  });
});

describe("R5b critical cases detected by the triage", () => {
  const outage = buildTriage({
    intent: "new_ticket",
    category: "email",
    affected: "company",
    urgency: { blocksWork: true, hasWorkaround: false, sameDayCommitment: null },
  });

  it("transfers right away when the whole company is stopped", () => {
    expect(planTurn(outage, context)).toMatchObject({
      action: "handoff",
      reason: "critical",
      rules: [{ rule: "R5b" }],
    });
  });

  it("keeps the agent when there is a workaround or only one person is affected", () => {
    const withWorkaround = { ...outage, urgency: { ...outage.urgency, hasWorkaround: true } };
    expect(planTurn(withWorkaround, context).action).toBe("respond");
    expect(planTurn({ ...outage, affected: "individual" }, context).action).toBe("respond");
    expect(planTurn({ ...outage, affected: "unknown" }, context).action).toBe("respond");
  });
});

describe("grounded answers", () => {
  it("requires a tool before answering a status question or a how-to question", () => {
    for (const intent of ["ticket_status", "question"] as const) {
      expect(planTurn(buildTriage({ intent }), context)).toMatchObject({
        action: "respond",
        requiresTool: true,
      });
    }
  });

  it("lets the model talk first when it is collecting data for a new ticket", () => {
    expect(planTurn(buildTriage({ intent: "new_ticket" }), context)).toMatchObject({
      action: "respond",
      requiresTool: false,
    });
  });
});
