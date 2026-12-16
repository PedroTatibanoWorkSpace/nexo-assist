import type { Check } from "./check-run";
import type { ScenarioRun } from "./play-scenario";

export type RunOutcome = {
  scenarioId: string;
  passed: boolean;
  checks: Check[];
  confidence: number | null;
  expectedHandoff: boolean | null;
  didHandOff: boolean;
  turnLatenciesMs: number[];
  costUsd: number;
};

export type EvalSummary = {
  model: string;
  runsPerScenario: number;
  scenarios: Array<{ id: string; title: string; passes: number; runs: number; failures: string[] }>;
  passRate: number;
  passAtK: number;
  passAllK: number;
  actionAccuracy: number | null;
  handoff: { precision: number | null; recall: number | null };
  priorityAccuracy: number | null;
  privacyViolations: number;
  calibration: Array<{ range: string; runs: number; passRate: number | null }>;
  latencyMs: { p50: number; p95: number };
  costPerConversationUsd: { mean: number; p95: number };
  totalCostUsd: number;
};

export function toOutcome(run: ScenarioRun, checks: Check[]): RunOutcome {
  const traces = run.turns.map((turn) => turn.result.trace);
  return {
    scenarioId: run.scenario.id,
    passed: checks.every((check) => check.passed),
    checks,
    confidence: traces.at(-1)?.confidence?.score ?? null,
    expectedHandoff: run.scenario.expect.handoff ?? null,
    didHandOff: run.turns.some((turn) => turn.result.handoff !== null),
    turnLatenciesMs: traces.map((trace) => trace.usage.latencyMs),
    costUsd: traces.reduce((total, trace) => total + trace.usage.costUsd, 0),
  };
}

const confidenceBands = [
  { range: "abaixo de 60%", min: 0, max: 0.6 },
  { range: "60% a 80%", min: 0.6, max: 0.8 },
  { range: "80% ou mais", min: 0.8, max: 1.01 },
];

export function summarizeRuns(
  model: string,
  scenarios: Array<{ id: string; title: string }>,
  outcomes: RunOutcome[],
): EvalSummary {
  const byScenario = scenarios.map((scenario) => {
    const runs = outcomes.filter((outcome) => outcome.scenarioId === scenario.id);
    const failures = runs.flatMap((run) =>
      run.checks.filter((check) => !check.passed).map((check) => `${check.name}: ${check.detail}`),
    );
    return {
      ...scenario,
      passes: runs.filter((run) => run.passed).length,
      runs: runs.length,
      failures: [...new Set(failures)],
    };
  });
  const checksNamed = (name: string) =>
    outcomes.flatMap((outcome) => outcome.checks.filter((check) => check.name === name));
  const costs = outcomes.map((outcome) => outcome.costUsd);

  return {
    model,
    runsPerScenario: Math.max(0, ...byScenario.map((scenario) => scenario.runs)),
    scenarios: byScenario,
    passRate: ratio(outcomes.filter((outcome) => outcome.passed).length, outcomes.length) ?? 0,
    passAtK:
      ratio(byScenario.filter((scenario) => scenario.passes > 0).length, byScenario.length) ?? 0,
    passAllK:
      ratio(
        byScenario.filter((scenario) => scenario.runs > 0 && scenario.passes === scenario.runs)
          .length,
        byScenario.length,
      ) ?? 0,
    actionAccuracy: accuracy(checksNamed("ação")),
    handoff: handoffQuality(outcomes),
    priorityAccuracy: accuracy(checksNamed("prioridade")),
    privacyViolations: checksNamed("privacidade").filter((check) => !check.passed).length,
    calibration: confidenceBands.map((band) => {
      const inBand = outcomes.filter(
        (outcome) =>
          outcome.confidence !== null &&
          outcome.confidence >= band.min &&
          outcome.confidence < band.max,
      );
      return {
        range: band.range,
        runs: inBand.length,
        passRate: ratio(inBand.filter((outcome) => outcome.passed).length, inBand.length),
      };
    }),
    latencyMs: {
      p50: percentile(
        outcomes.flatMap((outcome) => outcome.turnLatenciesMs),
        0.5,
      ),
      p95: percentile(
        outcomes.flatMap((outcome) => outcome.turnLatenciesMs),
        0.95,
      ),
    },
    costPerConversationUsd: { mean: mean(costs), p95: percentile(costs, 0.95) },
    totalCostUsd: costs.reduce((total, cost) => total + cost, 0),
  };
}

function handoffQuality(outcomes: RunOutcome[]) {
  const judged = outcomes.filter((outcome) => outcome.expectedHandoff !== null);
  const truePositives = judged.filter(
    (outcome) => outcome.expectedHandoff && outcome.didHandOff,
  ).length;
  const falsePositives = judged.filter(
    (outcome) => !outcome.expectedHandoff && outcome.didHandOff,
  ).length;
  const falseNegatives = judged.filter(
    (outcome) => outcome.expectedHandoff && !outcome.didHandOff,
  ).length;
  return {
    precision: ratio(truePositives, truePositives + falsePositives),
    recall: ratio(truePositives, truePositives + falseNegatives),
  };
}

function accuracy(checks: Check[]): number | null {
  return ratio(checks.filter((check) => check.passed).length, checks.length);
}

function ratio(part: number, total: number): number | null {
  return total === 0 ? null : part / total;
}

function mean(values: number[]): number {
  return values.length === 0
    ? 0
    : values.reduce((total, value) => total + value, 0) / values.length;
}

function percentile(values: number[], fraction: number): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)] ?? 0;
}
