import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { resolveModel, scriptedModelId } from "@nexo/agent";
import { checkRun } from "./check-run";
import { playScenario } from "./play-scenario";
import { renderReport } from "./render-report";
import { scenarios } from "./scenarios/all-scenarios";
import { holdoutScenarios } from "./scenarios/holdout-scenarios";
import { type RunOutcome, summarizeRuns, toOutcome } from "./summarize-runs";

const { values } = parseArgs({
  options: {
    models: { type: "string", default: process.env.AGENT_MODEL ?? "claude-haiku-5-5" },
    runs: { type: "string", default: "3" },
    budget: { type: "string", default: "5" },
    only: { type: "string", default: "" },
    concurrency: { type: "string", default: "4" },
    note: { type: "string", default: "" },
    set: { type: "string", default: "main" },
    transcripts: { type: "string", default: "" },
  },
});

const models = values.models.split(",").map((model) => model.trim());
const runs = Number(values.runs);
const budgetUsd = Number(values.budget);
const isHoldout = values.set === "holdout";
const scenarioSet = isHoldout ? holdoutScenarios : scenarios;
const selected = values.only
  ? scenarioSet.filter((scenario) => values.only.split(",").includes(scenario.id))
  : scenarioSet;
const reportName = isHoldout ? "evals-holdout" : "evals";
const repositoryRoot = fileURLToPath(new URL("../../..", import.meta.url));
const notes: string[] = values.note ? [values.note] : [];
let spentUsd = 0;

const summaries = [];
for (const modelId of models) {
  const model = resolveModel(modelId, process.env.ANTHROPIC_API_KEY ?? "");
  const outcomes: RunOutcome[] = [];
  const queue = Array.from({ length: runs }, (_, runIndex) =>
    selected.map((scenario) => ({ scenario, runIndex })),
  ).flat();
  const workers = Array.from({ length: Number(values.concurrency) }, async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      if (spentUsd >= budgetUsd) {
        notes.push(`Rodada interrompida no teto de US$ ${budgetUsd.toFixed(2)}.`);
        return;
      }
      const run = await playScenario(job.scenario, model, 1000 + job.runIndex);
      const checks = checkRun(run);
      const outcome = toOutcome(run, checks);
      if (values.transcripts) {
        mkdirSync(values.transcripts, { recursive: true });
        writeFileSync(
          `${values.transcripts}/${modelId}-${job.scenario.id}-${job.runIndex + 1}.json`,
          JSON.stringify(
            { checks, drafts: run.drafts, error: run.error, turns: run.turns },
            null,
            2,
          ),
        );
      }
      spentUsd += outcome.costUsd;
      outcomes.push(outcome);
      process.stdout.write(
        `${modelId} ${job.scenario.id} #${job.runIndex + 1} ${outcome.passed ? "ok" : "falhou"}\n`,
      );
    }
  });
  await Promise.all(workers);
  summaries.push(summarizeRuns(modelId, selected, outcomes));
}

if (models.includes(scriptedModelId)) {
  notes.push("Rodada com o modelo roteirizado: serve para testar o executor, não mede qualidade.");
}
const report = renderReport(
  summaries,
  new Date(),
  [...new Set(notes)],
  isHoldout ? "Evals: cenários separados" : "Evals",
);
mkdirSync(`${repositoryRoot}/docs/${reportName}`, { recursive: true });
writeFileSync(`${repositoryRoot}/docs/${reportName}.md`, `${report}\n`);
for (const summary of summaries) {
  writeFileSync(
    `${repositoryRoot}/docs/${reportName}/${summary.model}.json`,
    `${JSON.stringify(summary, null, 2)}\n`,
  );
}
process.stdout.write(`\nRelatório em docs/${reportName}.md. Gasto: US$ ${spentUsd.toFixed(4)}\n`);
