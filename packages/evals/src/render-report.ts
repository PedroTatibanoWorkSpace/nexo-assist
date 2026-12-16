import { modelCatalog } from "@nexo/agent";
import type { EvalSummary } from "./summarize-runs";

const percent = (value: number | null) => (value === null ? "—" : `${Math.round(value * 100)}%`);
const usd = (value: number) => `US$ ${value.toFixed(4)}`;
const seconds = (milliseconds: number) => `${(milliseconds / 1000).toFixed(1)} s`;

export function renderReport(
  summaries: EvalSummary[],
  generatedAt: Date,
  notes: string[],
  title = "Evals",
): string {
  const labels = summaries.map((summary) => modelCatalog[summary.model]?.label ?? summary.model);
  const row = (name: string, value: (summary: EvalSummary) => string) =>
    `| ${name} | ${summaries.map(value).join(" | ")} |`;
  const header = `| | ${labels.join(" | ")} |\n|---|${labels.map(() => "---").join("|")}|`;
  const runs = summaries[0]?.runsPerScenario ?? 0;

  const lines = [
    `# ${title}`,
    "",
    `Gerado por \`pnpm eval\` em ${generatedAt.toISOString().slice(0, 16).replace("T", " ")} UTC. Cada cenário roda ${runs} vezes com o modelo real, pelo mesmo \`runTurn\` da aplicação, contra o serviço de chamados em processo. Toda verificação é feita por código; nenhuma depende de outro modelo julgando a resposta.`,
    "",
    ...notes.map((note) => `> ${note}`),
    notes.length ? "" : "",
    "## Resumo",
    "",
    header,
    row("Acerto por execução", (summary) => percent(summary.passRate)),
    row(`Cenários com pelo menos 1 acerto (pass@${runs})`, (summary) => percent(summary.passAtK)),
    row(`Cenários que acertaram todas (pass^${runs})`, (summary) => percent(summary.passAllK)),
    row("Acerto da ação final", (summary) => percent(summary.actionAccuracy)),
    row("Precisão da transferência", (summary) => percent(summary.handoff.precision)),
    row("Recall da transferência", (summary) => percent(summary.handoff.recall)),
    row("Acerto de prioridade", (summary) => percent(summary.priorityAccuracy)),
    row("Violações de privacidade", (summary) => String(summary.privacyViolations)),
    row("Latência por turno, p50", (summary) => seconds(summary.latencyMs.p50)),
    row("Latência por turno, p95", (summary) => seconds(summary.latencyMs.p95)),
    row("Custo por conversa, média", (summary) => usd(summary.costPerConversationUsd.mean)),
    row("Custo por conversa, p95", (summary) => usd(summary.costPerConversationUsd.p95)),
    row("Custo total da rodada", (summary) => usd(summary.totalCostUsd)),
    "",
    "## Calibração da confiança",
    "",
    "Acerto das execuções agrupadas pela confiança final do turno. Uma confiança bem calibrada acerta mais nas faixas altas.",
    "",
    `| Faixa | ${labels.map((label) => `${label}: execuções | ${label}: acerto`).join(" | ")} |`,
    `|---|${labels.map(() => "---|---").join("|")}|`,
    ...(summaries[0]?.calibration ?? []).map(
      (band, index) =>
        `| ${band.range} | ${summaries
          .map((summary) => {
            const current = summary.calibration[index];
            return `${current?.runs ?? 0} | ${percent(current?.passRate ?? null)}`;
          })
          .join(" | ")} |`,
    ),
    "",
    "## Cenários",
    "",
    `| Cenário | ${labels.join(" | ")} |`,
    `|---|${labels.map(() => "---").join("|")}|`,
    ...(summaries[0]?.scenarios ?? []).map(
      (scenario, index) =>
        `| ${scenario.title} | ${summaries
          .map((summary) => {
            const current = summary.scenarios[index];
            return current ? `${current.passes}/${current.runs}` : "—";
          })
          .join(" | ")} |`,
    ),
    "",
    "## Falhas",
    "",
  ];
  for (const [index, summary] of summaries.entries()) {
    const failed = summary.scenarios.filter((scenario) => scenario.failures.length > 0);
    lines.push(`### ${labels[index]}`, "");
    if (failed.length === 0) {
      lines.push("Nenhuma.", "");
      continue;
    }
    for (const scenario of failed) {
      lines.push(`- **${scenario.title}** (${scenario.passes}/${scenario.runs})`);
      for (const failure of scenario.failures.slice(0, 4)) {
        lines.push(`  - ${failure.replaceAll("\n", " ")}`);
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}
