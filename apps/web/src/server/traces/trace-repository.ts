import { type DecisionTrace, decisionTraceSchema } from "@nexo/core";
import { gte, inArray, sum } from "drizzle-orm";
import type { AppDatabase } from "../database/open-database";
import { decisionTraces } from "../database/schema";

export function createTraceRepository(database: AppDatabase) {
  return {
    save(messageId: string, conversationId: string, trace: DecisionTrace, now: Date): void {
      database
        .insert(decisionTraces)
        .values({
          messageId,
          conversationId,
          intent: trace.understood.intent,
          finalAction: trace.decision.finalAction,
          confidence: trace.confidence?.score ?? null,
          costUsd: trace.usage.costUsd,
          latencyMs: trace.usage.latencyMs,
          trace,
          createdAt: now,
        })
        .run();
    },

    byMessage(messageIds: string[]): Map<string, DecisionTrace> {
      if (messageIds.length === 0) {
        return new Map();
      }
      const rows = database
        .select()
        .from(decisionTraces)
        .where(inArray(decisionTraces.messageId, messageIds))
        .all();
      return new Map(rows.map((row) => [row.messageId, decisionTraceSchema.parse(row.trace)]));
    },

    spentSince(since: Date): number {
      const row = database
        .select({ total: sum(decisionTraces.costUsd) })
        .from(decisionTraces)
        .where(gte(decisionTraces.createdAt, since))
        .get();
      return Number(row?.total ?? 0);
    },
  };
}
