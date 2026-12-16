import { describe, expect, it } from "vitest";
import { decideHandoff, routeHandoff } from "./handoff";

const calm = {
  requested: null,
  hasCriticalPriority: false,
  hasOverdueTicket: false,
  isConfidenceLow: false,
};

describe("R5 handoff decision", () => {
  it("keeps the conversation with the agent when nothing calls for an analyst", () => {
    expect(decideHandoff(calm)).toEqual({ kind: "none" });
  });

  it("gives critical cases precedence over every other reason", () => {
    expect(
      decideHandoff({ ...calm, hasCriticalPriority: true, requested: "employee_request" }),
    ).toEqual({ kind: "transfer", reason: "critical" });
  });

  it("transfers on low confidence and only offers when a ticket is overdue", () => {
    expect(decideHandoff({ ...calm, isConfidenceLow: true, hasOverdueTicket: true })).toEqual({
      kind: "transfer",
      reason: "low_confidence",
    });
    expect(decideHandoff({ ...calm, hasOverdueTicket: true })).toEqual({
      kind: "offer",
      reason: "overdue",
    });
  });
});

describe("handoff routing", () => {
  it("sends critical cases to the critical queue", () => {
    expect(routeHandoff({ category: "email", priority: "critical" })).toBe("N2");
  });

  it("sends other cases to the queue of their category, or N1 without one", () => {
    expect(routeHandoff({ category: "network_vpn", priority: "high" })).toBe("N2");
    expect(routeHandoff({ category: "access", priority: null })).toBe("N1");
    expect(routeHandoff({ category: null, priority: null })).toBe("N1");
  });
});
