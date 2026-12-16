export type BucketPolicy = { capacity: number; refillPerSecond: number };
export type BucketState = { tokens: number; refilledAt: Date };

export type BucketDecision = { isAllowed: boolean; state: BucketState; retryAfterSeconds: number };

export function takeToken(
  state: BucketState | null,
  policy: BucketPolicy,
  now: Date,
): BucketDecision {
  const elapsedSeconds = state
    ? Math.max(0, (now.getTime() - state.refilledAt.getTime()) / 1000)
    : 0;
  const available = state
    ? Math.min(policy.capacity, state.tokens + elapsedSeconds * policy.refillPerSecond)
    : policy.capacity;
  if (available < 1) {
    return {
      isAllowed: false,
      state: { tokens: available, refilledAt: now },
      retryAfterSeconds: Math.ceil((1 - available) / policy.refillPerSecond),
    };
  }
  return {
    isAllowed: true,
    state: { tokens: available - 1, refilledAt: now },
    retryAfterSeconds: 0,
  };
}
