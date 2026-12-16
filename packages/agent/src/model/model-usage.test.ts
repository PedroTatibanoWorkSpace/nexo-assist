import { describe, expect, it } from "vitest";
import { modelProfile, UnknownModelError } from "./model-catalog";
import { addUsage, measureUsage } from "./model-usage";

const haiku = modelProfile("claude-haiku-5-5").prices;

describe("model cost", () => {
  it("prices uncached input, cache reads, cache writes and output separately", () => {
    const usage = measureUsage(
      {
        inputTokens: 3000,
        outputTokens: 200,
        cachedInputTokens: 2000,
        cacheCreationInputTokens: 500,
      },
      1,
      haiku,
    );
    expect(usage).toMatchObject({ inputTokens: 500, cacheReadTokens: 2000, cacheWriteTokens: 500 });
    expect(usage.costUsd).toBeCloseTo(
      (500 * 0.1 + 200 * 0.5 + 2000 * 0.01 + 500 * 0.125) / 1_000_000,
      12,
    );
  });

  it("adds the usage of several model calls", () => {
    const call = measureUsage({ inputTokens: 1000, outputTokens: 100 }, 1, haiku);
    expect(addUsage(call, call)).toMatchObject({
      modelCalls: 2,
      inputTokens: 2000,
      outputTokens: 200,
    });
  });

  it("refuses a model without a price instead of counting it as free", () => {
    expect(() => modelProfile("claude-unknown")).toThrow(UnknownModelError);
  });
});
