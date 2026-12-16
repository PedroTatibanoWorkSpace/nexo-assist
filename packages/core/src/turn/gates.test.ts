import { describe, expect, it } from "vitest";
import { evaluateGates } from "./gates";

const withAgent = { status: "agent" as const, messagesSent: 3, text: "Minha VPN caiu" };

describe("turn gates", () => {
  it("lets the message through and counts it", () => {
    expect(evaluateGates(withAgent)).toEqual({ outcome: "proceed", messagesUsed: 4 });
  });

  it("keeps the agent silent while the conversation is with an analyst", () => {
    expect(evaluateGates({ ...withAgent, status: "waiting_analyst" })).toEqual({ outcome: "hold" });
    expect(evaluateGates({ ...withAgent, status: "with_analyst" })).toEqual({ outcome: "hold" });
  });

  it("refuses empty and oversized messages before calling the model", () => {
    expect(evaluateGates({ ...withAgent, text: "   " })).toMatchObject({ outcome: "refuse" });
    expect(evaluateGates({ ...withAgent, text: "a".repeat(2001) })).toMatchObject({
      outcome: "refuse",
      message: expect.stringContaining("2000"),
    });
  });
});

describe("R9 message limit per session", () => {
  it("accepts the 30th message", () => {
    expect(evaluateGates({ ...withAgent, messagesSent: 29 })).toEqual({
      outcome: "proceed",
      messagesUsed: 30,
    });
  });

  it("refuses the 31st message and offers an analyst", () => {
    expect(evaluateGates({ ...withAgent, messagesSent: 30 })).toMatchObject({
      outcome: "refuse",
      rule: "R9",
      offersAnalyst: true,
    });
  });
});
