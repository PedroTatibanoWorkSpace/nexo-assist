import { createApp } from "../app";
import { openDatabase } from "../database/connection";
import type { LegacyBehavior } from "../legacy/legacy-instability";
import { createSeededRandom } from "../legacy/seeded-random";
import { seedDatabase } from "../seed/seed-database";

export const testToken = "test-service-token-0123456789";
export const seededAt = new Date("2026-12-16T10:00:00-03:00");

export const stableLegacy: LegacyBehavior = {
  failureRate: 0,
  timeoutRate: 0,
  latencyMs: { min: 0, max: 0 },
  outage: null,
  hangMs: 0,
};

export function createTestApp(legacy: Partial<LegacyBehavior> = {}, seed = 7) {
  const database = openDatabase(":memory:");
  seedDatabase(database, seededAt);
  const app = createApp({
    database,
    serviceToken: testToken,
    legacy: { ...stableLegacy, ...legacy },
    random: createSeededRandom(seed),
    now: () => seededAt,
  });

  const send = (
    as: { employee: string } | { analyst: string },
    path: string,
    init: { method?: string; body?: unknown; idempotencyKey?: string } = {},
  ) =>
    app.request(`/api${path}`, {
      method: init.method ?? "GET",
      headers: {
        authorization: `Bearer ${testToken}`,
        "content-type": "application/json",
        ...("employee" in as ? { "x-requester-id": as.employee } : { "x-analyst-id": as.analyst }),
        ...(init.idempotencyKey ? { "idempotency-key": init.idempotencyKey } : {}),
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
    });

  return { app, database, send };
}
