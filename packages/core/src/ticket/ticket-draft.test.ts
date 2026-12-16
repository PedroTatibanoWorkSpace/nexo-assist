import { describe, expect, it } from "vitest";
import { assessTicketDraft, type TicketDraftInput } from "./ticket-draft";

const now = new Date("2026-12-16T09:43:00-03:00");

const vpnDraft: TicketDraftInput = {
  title: "VPN não conecta no notebook, erro 809",
  description: "Desde ontem o notebook com Windows 11 não conecta na VPN e mostra o erro 809.",
  type: "INC",
  category: "network_vpn",
  affected: "individual",
  urgency: {
    blocksWork: false,
    hasWorkaround: null,
    sameDayCommitment: "reunião com cliente às 14h",
  },
};

describe("R1 required fields", () => {
  it("accepts a draft with every required field", () => {
    expect(assessTicketDraft(vpnDraft, now).isComplete).toBe(true);
  });

  it("lists every missing field so the agent can ask for them", () => {
    const assessment = assessTicketDraft(
      { ...vpnDraft, title: null, category: null, affected: null },
      now,
    );
    expect(assessment).toEqual({
      isComplete: false,
      missingFields: ["title", "category", "affected"],
    });
  });

  it("treats a blank or too short description as missing", () => {
    const assessment = assessTicketDraft({ ...vpnDraft, description: "   vpn  " }, now);
    expect(assessment).toEqual({ isComplete: false, missingFields: ["description"] });
  });
});

describe("R8 priority and deadline on the draft", () => {
  it("computes priority, reason, queue and deadline in code", () => {
    const assessment = assessTicketDraft(vpnDraft, now);
    expect(assessment).toMatchObject({
      isComplete: true,
      draft: {
        priority: "high",
        priorityReason: "Alta: há um compromisso hoje (reunião com cliente às 14h).",
        queue: "N2",
        dueAt: new Date("2026-12-16T13:43:00-03:00"),
        responseTime: "4 h úteis",
      },
    });
  });

  it("assumes only the requester is affected when they do not know, and says so", () => {
    const assessment = assessTicketDraft({ ...vpnDraft, affected: "unknown" }, now);
    expect(assessment).toMatchObject({
      isComplete: true,
      draft: { affected: "individual", assumptions: [expect.stringContaining("só você")] },
    });
  });

  it("routes critical tickets to the critical queue whatever the category", () => {
    const outage = {
      ...vpnDraft,
      category: "email" as const,
      affected: "company" as const,
      urgency: { blocksWork: true, hasWorkaround: false, sameDayCommitment: null },
    };
    expect(assessTicketDraft(outage, now)).toMatchObject({
      draft: { priority: "critical", queue: "N2" },
    });
  });
});
