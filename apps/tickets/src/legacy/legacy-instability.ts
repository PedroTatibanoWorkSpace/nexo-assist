import { setTimeout as sleep } from "node:timers/promises";
import type { MiddlewareHandler } from "hono";
import { problem } from "../http/problem";
import type { Random } from "./seeded-random";

export type LegacyBehavior = {
  failureRate: number;
  timeoutRate: number;
  latencyMs: { min: number; max: number };
  outage: { start: Date; end: Date } | null;
  hangMs: number;
};

export type LegacyFate = "outage" | "fail_before" | "fail_after" | "hang" | "pass";

export function decideFate(
  behavior: LegacyBehavior,
  random: Random,
  now: Date,
  isMutation: boolean,
): LegacyFate {
  if (behavior.outage && now >= behavior.outage.start && now < behavior.outage.end) {
    return "outage";
  }
  const roll = random();
  if (roll < behavior.timeoutRate) {
    return "hang";
  }
  if (roll < behavior.timeoutRate + behavior.failureRate) {
    return isMutation && random() < 0.5 ? "fail_after" : "fail_before";
  }
  return "pass";
}

export function legacyInstability(
  behavior: LegacyBehavior,
  random: Random,
  now: () => Date,
): MiddlewareHandler {
  return async (context, next) => {
    const isMutation = context.req.method !== "GET";
    const fate = decideFate(behavior, random, now(), isMutation);
    const { min, max } = behavior.latencyMs;
    const delay = fate === "hang" ? behavior.hangMs : min + random() * (max - min);
    await sleep(delay, undefined, { signal: context.req.raw.signal }).catch(() => undefined);

    if (fate === "pass" || fate === "fail_after") {
      await next();
    }
    if (fate !== "pass") {
      context.res = undefined;
      context.res = unavailable(context);
    }
  };
}

function unavailable(context: Parameters<MiddlewareHandler>[0]) {
  return problem(context, 503, "legacy_unavailable", "O sistema de chamados não respondeu.");
}
