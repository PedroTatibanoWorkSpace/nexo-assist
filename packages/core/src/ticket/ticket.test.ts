import { describe, expect, it } from "vitest";
import {
  isTicketOpen,
  labelCategory,
  labelQueue,
  queueForCategory,
  ticketRefSchema,
  ticketSchema,
} from "./ticket";

describe("ticket contract", () => {
  it("parses a ticket from the service, turning ISO dates into dates", () => {
    const ticket = ticketSchema.parse({
      ref: "INC-20311",
      type: "INC",
      category: "hardware",
      priority: "medium",
      status: "waiting_analyst",
      title: "Notebook lento após atualização do Windows",
      description: "Lentidão geral desde a atualização.",
      affected: "individual",
      requesterId: "employee-ana",
      queue: "N2",
      assignee: null,
      createdAt: "2026-12-09T14:20:00.000Z",
      updatedAt: "2026-12-09T14:20:00.000Z",
      lastResponseAt: null,
      resolvedAt: null,
    });
    expect(ticket.createdAt).toEqual(new Date("2026-12-09T14:20:00.000Z"));
  });

  it("accepts only INC and REQ references with five digits", () => {
    expect(ticketRefSchema.safeParse("REQ-10442").success).toBe(true);
    expect(ticketRefSchema.safeParse("INC-2031").success).toBe(false);
    expect(ticketRefSchema.safeParse("CHG-20311").success).toBe(false);
  });

  it("reads category and queue labels and routing from the policy", () => {
    expect(labelCategory("network_vpn")).toBe("Rede e VPN");
    expect(labelQueue("N2")).toBe("Suporte N2");
    expect(queueForCategory("access")).toBe("N1");
  });

  it("treats every status but resolved as open", () => {
    expect(isTicketOpen({ status: "approved" })).toBe(true);
    expect(isTicketOpen({ status: "resolved" })).toBe(false);
  });
});
