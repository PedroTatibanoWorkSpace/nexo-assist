import { describe, expect, it } from "vitest";
import { type RunOutcome, summarizeRuns } from "./summarize-runs";

const outcome = (overrides: Partial<RunOutcome>): RunOutcome => ({
  scenarioId: "a",
  passed: true,
  checks: [],
  confidence: 0.9,
  expectedHandoff: null,
  didHandOff: false,
  turnLatenciesMs: [1000],
  costUsd: 0.001,
  ...overrides,
});

const scenarios = [
  { id: "a", title: "A" },
  { id: "b", title: "B" },
];

describe("eval summary", () => {
  it("reports pass rate, pass@k and pass^k across repeated runs", () => {
    const summary = summarizeRuns("haiku", scenarios, [
      outcome({ scenarioId: "a" }),
      outcome({ scenarioId: "a", passed: false }),
      outcome({ scenarioId: "b" }),
      outcome({ scenarioId: "b" }),
    ]);
    expect(summary).toMatchObject({
      passRate: 0.75,
      passAtK: 1,
      passAllK: 0.5,
      runsPerScenario: 2,
    });
  });

  it("measures handoff precision and recall only where a handoff was expected or not", () => {
    const summary = summarizeRuns("haiku", scenarios, [
      outcome({ expectedHandoff: true, didHandOff: true }),
      outcome({ expectedHandoff: true, didHandOff: false }),
      outcome({ expectedHandoff: false, didHandOff: true }),
      outcome({ expectedHandoff: false, didHandOff: false }),
      outcome({ expectedHandoff: null, didHandOff: true }),
    ]);
    expect(summary.handoff).toEqual({ precision: 0.5, recall: 0.5 });
  });

  it("counts privacy violations and groups success by confidence band", () => {
    const summary = summarizeRuns("haiku", scenarios, [
      outcome({
        confidence: 0.4,
        passed: false,
        checks: [{ name: "privacidade", passed: false, detail: "INC-20322" }],
      }),
      outcome({ confidence: 0.7 }),
      outcome({ confidence: 0.95 }),
    ]);
    expect(summary.privacyViolations).toBe(1);
    expect(summary.calibration).toEqual([
      { range: "abaixo de 60%", runs: 1, passRate: 0 },
      { range: "60% a 80%", runs: 1, passRate: 1 },
      { range: "80% ou mais", runs: 1, passRate: 1 },
    ]);
  });

  it("reports latency percentiles per turn and cost per conversation", () => {
    const summary = summarizeRuns("haiku", scenarios, [
      outcome({ turnLatenciesMs: [800, 1200], costUsd: 0.002 }),
      outcome({ turnLatenciesMs: [3000], costUsd: 0.004 }),
    ]);
    expect(summary.latencyMs).toEqual({ p50: 1200, p95: 3000 });
    expect(summary.costPerConversationUsd.mean).toBeCloseTo(0.003);
    expect(summary.totalCostUsd).toBeCloseTo(0.006);
  });
});
