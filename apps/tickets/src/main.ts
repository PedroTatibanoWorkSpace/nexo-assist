import { randomInt } from "node:crypto";
import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import pino from "pino";
import { createApp } from "./app";
import { openDatabase } from "./database/connection";
import { readEnvironment } from "./env";
import { createSeededRandom } from "./legacy/seeded-random";
import { isDatabaseEmpty, seedDatabase } from "./seed/seed-database";

const logger = pino({ name: "tickets" });
const environment = readEnvironment(process.env);
const database = openDatabase(environment.TICKETS_DATABASE_PATH, resolve(process.cwd(), "drizzle"));

if (isDatabaseEmpty(database)) {
  seedDatabase(database, new Date());
  logger.info({ event: "database_seeded", path: environment.TICKETS_DATABASE_PATH });
}

const app = createApp({
  database,
  serviceToken: environment.TICKETS_SERVICE_TOKEN,
  legacy: {
    failureRate: environment.LEGACY_FAILURE_RATE,
    timeoutRate: environment.LEGACY_TIMEOUT_RATE,
    latencyMs: environment.LEGACY_LATENCY_MS,
    outage: environment.LEGACY_OUTAGE,
    hangMs: 30_000,
  },
  random: createSeededRandom(environment.LEGACY_SEED ?? randomInt(2 ** 31)),
  now: () => new Date(),
});

serve({ fetch: app.fetch, port: environment.TICKETS_PORT }, (address) => {
  logger.info({ event: "listening", port: address.port });
});
