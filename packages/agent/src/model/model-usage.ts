import type { ModelPrices } from "./model-catalog";

export type ModelUsage = {
  modelCalls: number;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  costUsd: number;
};

export const emptyUsage: ModelUsage = {
  modelCalls: 0,
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  costUsd: 0,
};

export type ReportedUsage = {
  inputTokens?: number | undefined;
  outputTokens?: number | undefined;
  cachedInputTokens?: number | undefined;
  cacheCreationInputTokens?: number | undefined;
};

export function measureUsage(
  reported: ReportedUsage,
  modelCalls: number,
  prices: ModelPrices,
): ModelUsage {
  const cacheReadTokens = reported.cachedInputTokens ?? 0;
  const cacheWriteTokens = reported.cacheCreationInputTokens ?? 0;
  const inputTokens = Math.max(0, (reported.inputTokens ?? 0) - cacheReadTokens - cacheWriteTokens);
  const outputTokens = reported.outputTokens ?? 0;
  const costUsd =
    (inputTokens * prices.inputPerMillion +
      outputTokens * prices.outputPerMillion +
      cacheReadTokens * prices.cacheReadPerMillion +
      cacheWriteTokens * prices.cacheWritePerMillion) /
    1_000_000;
  return { modelCalls, inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, costUsd };
}

export function addUsage(left: ModelUsage, right: ModelUsage): ModelUsage {
  return {
    modelCalls: left.modelCalls + right.modelCalls,
    inputTokens: left.inputTokens + right.inputTokens,
    outputTokens: left.outputTokens + right.outputTokens,
    cacheReadTokens: left.cacheReadTokens + right.cacheReadTokens,
    cacheWriteTokens: left.cacheWriteTokens + right.cacheWriteTokens,
    costUsd: left.costUsd + right.costUsd,
  };
}
