import { describe, expect, it } from "vitest";
import { computeBackoffDelay } from "./backoff";

const policy = { attempts: 3, baseDelayMs: 150, maxDelayMs: 1000 };

describe("exponential backoff with full jitter", () => {
  it("doubles the ceiling at each attempt", () => {
    expect([1, 2, 3].map((attempt) => computeBackoffDelay(policy, attempt, () => 1))).toEqual([
      150, 300, 600,
    ]);
  });

  it("never waits more than the maximum", () => {
    expect(computeBackoffDelay(policy, 10, () => 1)).toBe(1000);
  });

  it("spreads retries between zero and the ceiling", () => {
    expect(computeBackoffDelay(policy, 2, () => 0)).toBe(0);
    expect(computeBackoffDelay(policy, 2, () => 0.5)).toBe(150);
  });
});
