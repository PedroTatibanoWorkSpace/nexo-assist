import { describe, expect, it } from "vitest";
import { createTestApp, stableLegacy } from "../testing/create-test-app";
import { decideFate } from "./legacy-instability";
import { createSeededRandom } from "./seeded-random";

const ana = { employee: "employee-ana" };
const at = new Date("2026-12-16T10:00:00-03:00");

describe("legacy instability", () => {
  it("is reproducible with a fixed seed", () => {
    const behavior = { ...stableLegacy, failureRate: 0.3, timeoutRate: 0.1 };
    const fates = (seed: number) => {
      const random = createSeededRandom(seed);
      return Array.from({ length: 20 }, () => decideFate(behavior, random, at, true));
    };
    expect(fates(42)).toEqual(fates(42));
    expect(fates(42)).not.toEqual(fates(43));
  });

  it("fails close to the configured rates", () => {
    const random = createSeededRandom(1);
    const behavior = { ...stableLegacy, failureRate: 0.15, timeoutRate: 0.05 };
    const fates = Array.from({ length: 10_000 }, () => decideFate(behavior, random, at, false));
    const share = (fate: string) =>
      fates.filter((candidate) => candidate === fate).length / fates.length;
    expect(share("fail_before")).toBeCloseTo(0.15, 1);
    expect(share("hang")).toBeCloseTo(0.05, 1);
    expect(share("fail_after")).toBe(0);
  });

  it("is down for every request during an outage window", () => {
    const outage = { start: new Date(at.getTime() - 1000), end: new Date(at.getTime() + 1000) };
    const fate = decideFate({ ...stableLegacy, outage }, createSeededRandom(1), at, false);
    expect(fate).toBe("outage");
  });

  it("answers 503 with a typed problem when it fails", async () => {
    const { send } = createTestApp({ failureRate: 1 });
    const response = await send(ana, "/tickets");
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ error: { code: "legacy_unavailable" } });
  });

  it("creates the ticket only once when answers are lost and the client retries the same key", async () => {
    const { send, database } = createTestApp({ failureRate: 1 }, 3);
    const body = {
      type: "REQ",
      category: "hardware",
      priority: "low",
      title: "Headset novo",
      description: "Meu headset quebrou e preciso de outro.",
      affected: "individual",
      queue: "N1",
    };
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await send(ana, "/tickets", {
        method: "POST",
        body,
        idempotencyKey: "D-500",
      });
      statuses.push(response.status);
    }
    const created = database.query.tickets.findMany().sync();
    expect(statuses.every((status) => status === 503)).toBe(true);
    expect(created.filter((ticket) => ticket.title === "Headset novo")).toHaveLength(1);
  });
});
