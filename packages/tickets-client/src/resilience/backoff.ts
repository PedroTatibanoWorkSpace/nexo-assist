export type BackoffPolicy = {
  attempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
};

export function computeBackoffDelay(
  policy: BackoffPolicy,
  attempt: number,
  random: () => number,
): number {
  return Math.round(
    random() * Math.min(policy.maxDelayMs, policy.baseDelayMs * 2 ** (attempt - 1)),
  );
}
