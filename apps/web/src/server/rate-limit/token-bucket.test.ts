import { describe, expect, it } from "vitest";
import { clientAddress } from "./rate-limiter";
import { takeToken } from "./token-bucket";

const policy = { capacity: 3, refillPerSecond: 1 };
const at = (seconds: number) => new Date(Date.UTC(2026, 11, 16, 13, 0, seconds));

describe("token bucket", () => {
  it("allows a burst up to the capacity and then refuses", () => {
    let state = null;
    const outcomes: boolean[] = [];
    for (let request = 0; request < 4; request += 1) {
      const decision = takeToken(state, policy, at(0));
      outcomes.push(decision.isAllowed);
      state = decision.state;
    }
    expect(outcomes).toEqual([true, true, true, false]);
  });

  it("refills over time and says how long to wait", () => {
    const empty = { tokens: 0, refilledAt: at(0) };
    expect(takeToken(empty, policy, at(0))).toMatchObject({
      isAllowed: false,
      retryAfterSeconds: 1,
    });
    expect(takeToken(empty, policy, at(2))).toMatchObject({
      isAllowed: true,
      state: { tokens: 1 },
    });
  });

  it("never stores more than the capacity", () => {
    expect(takeToken({ tokens: 1, refilledAt: at(0) }, policy, at(50)).state.tokens).toBe(2);
  });
});

describe("client address", () => {
  it("trusts the hop added by the platform proxy, not the one sent by the client", () => {
    const headers = new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.7" });
    expect(clientAddress(headers)).toBe("203.0.113.7");
  });
});
