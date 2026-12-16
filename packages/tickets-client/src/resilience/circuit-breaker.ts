export type CircuitState = "closed" | "open" | "half_open";

export type CircuitBreakerOptions = {
  failureThreshold: number;
  cooldownMs: number;
  now: () => number;
};

export function createCircuitBreaker({ failureThreshold, cooldownMs, now }: CircuitBreakerOptions) {
  let state: CircuitState = "closed";
  let consecutiveFailures = 0;
  let openedAt = 0;
  let isTrialInFlight = false;

  return {
    get state(): CircuitState {
      return state;
    },

    tryAcquire(): boolean {
      if (state === "open" && now() - openedAt >= cooldownMs) {
        state = "half_open";
      }
      if (state === "half_open") {
        if (isTrialInFlight) {
          return false;
        }
        isTrialInFlight = true;
        return true;
      }
      return state === "closed";
    },

    recordSuccess(): void {
      state = "closed";
      consecutiveFailures = 0;
      isTrialInFlight = false;
    },

    recordFailure(): void {
      isTrialInFlight = false;
      consecutiveFailures += 1;
      if (state === "half_open" || consecutiveFailures >= failureThreshold) {
        state = "open";
        openedAt = now();
      }
    },
  };
}

export type CircuitBreaker = ReturnType<typeof createCircuitBreaker>;
