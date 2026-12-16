import { describe, expect, it } from "vitest";
import { createCircuitBreaker } from "./circuit-breaker";

function breakerWithClock() {
  let now = 0;
  const breaker = createCircuitBreaker({ failureThreshold: 3, cooldownMs: 1000, now: () => now });
  return { breaker, advance: (milliseconds: number) => (now += milliseconds) };
}

describe("circuit breaker", () => {
  it("opens after consecutive failures and rejects without calling the service", () => {
    const { breaker } = breakerWithClock();
    for (let failure = 0; failure < 3; failure += 1) {
      breaker.tryAcquire();
      breaker.recordFailure();
    }
    expect(breaker.state).toBe("open");
    expect(breaker.tryAcquire()).toBe(false);
  });

  it("resets the count after a success", () => {
    const { breaker } = breakerWithClock();
    breaker.recordFailure();
    breaker.recordFailure();
    breaker.recordSuccess();
    breaker.recordFailure();
    expect(breaker.state).toBe("closed");
  });

  it("lets a single trial through after the cooldown and closes when it succeeds", () => {
    const { breaker, advance } = breakerWithClock();
    for (let failure = 0; failure < 3; failure += 1) breaker.recordFailure();
    advance(1000);
    expect(breaker.tryAcquire()).toBe(true);
    expect(breaker.state).toBe("half_open");
    expect(breaker.tryAcquire()).toBe(false);
    breaker.recordSuccess();
    expect(breaker.state).toBe("closed");
  });

  it("opens again when the trial fails", () => {
    const { breaker, advance } = breakerWithClock();
    for (let failure = 0; failure < 3; failure += 1) breaker.recordFailure();
    advance(1000);
    breaker.tryAcquire();
    breaker.recordFailure();
    expect(breaker.state).toBe("open");
    expect(breaker.tryAcquire()).toBe(false);
  });
});
