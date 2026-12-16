import { eq } from "drizzle-orm";
import type { AppDatabase } from "../database/open-database";
import { rateLimitBuckets } from "../database/schema";
import { type BucketPolicy, takeToken } from "./token-bucket";

export const rateLimits = {
  chatPerEmployee: { capacity: 8, refillPerSecond: 8 / 60 },
  chatPerAddress: { capacity: 30, refillPerSecond: 30 / 60 },
  signInPerAddress: { capacity: 10, refillPerSecond: 10 / 60 },
} satisfies Record<string, BucketPolicy>;

export function consumeRateLimit(
  database: AppDatabase,
  key: string,
  policy: BucketPolicy,
  now: Date,
): { isAllowed: boolean; retryAfterSeconds: number } {
  return database.transaction((transaction) => {
    const stored = transaction
      .select()
      .from(rateLimitBuckets)
      .where(eq(rateLimitBuckets.key, key))
      .get();
    const decision = takeToken(stored ?? null, policy, now);
    transaction
      .insert(rateLimitBuckets)
      .values({ key, ...decision.state })
      .onConflictDoUpdate({ target: rateLimitBuckets.key, set: decision.state })
      .run();
    return { isAllowed: decision.isAllowed, retryAfterSeconds: decision.retryAfterSeconds };
  });
}

export function clientAddress(headers: Headers): string {
  const lastHop = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  return lastHop || headers.get("x-real-ip") || "local";
}
