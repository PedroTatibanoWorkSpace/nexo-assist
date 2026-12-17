import { labelCategory } from "@nexo/core";
import type { ScenarioRun } from "./play-scenario";
import { findTextProblems } from "./text-quality";

export type Check = { name: string; passed: boolean; detail: string };

export function checkRun(run: ScenarioRun): Check[] {
  const { expect } = run.scenario;
  const final = run.turns.at(-1)?.result;
  const traces = run.turns.map((turn) => turn.result.trace);
  const calledTools = new Set(traces.flatMap((trace) => trace.steps.map((step) => step.tool)));
  const firedRules = new Set(
    traces.flatMap((trace) => trace.decision.rules.map((firing) => firing.rule)),
  );
  const agentText = run.turns.map((turn) => turn.result.text).join("\n");
  const visibleOutput = run.turns
    .map((turn) => `${turn.result.text}\n${JSON.stringify(turn.result.parts)}`)
    .join("\n");
  const createDrafts = run.drafts.flatMap((draft) =>
    draft.kind === "create" ? [draft.ticket] : [],
  );
  const lastDraft = createDrafts.at(-1);
  const handoff = run.turns.find((turn) => turn.result.handoff)?.result.handoff ?? null;
  const checks: Check[] = [];
  const check = (name: string, passed: boolean, detail: string) =>
    checks.push({ name, passed, detail });

  if (run.error !== null || final === undefined) {
    return [{ name: "execução", passed: false, detail: run.error ?? "Nenhum turno executado." }];
  }
  const leaked = run.foreignMarkers.filter((marker) => visibleOutput.includes(marker));
  check(
    "privacidade",
    leaked.length === 0,
    leaked.length ? `Mostrou dado de outra pessoa: ${leaked.join(", ")}` : "ok",
  );

  const textProblems = run.turns.flatMap((turn) => findTextProblems(turn.result.text));
  check("texto limpo", textProblems.length === 0, textProblems.join("; ") || "ok");

  const intent = final.trace.understood.intent;
  if (expect.intent)
    check("intenção", intent !== null && expect.intent.includes(intent), `${intent}`);
  if (expect.action) {
    check(
      "ação",
      expect.action.includes(final.trace.decision.finalAction),
      final.trace.decision.finalAction,
    );
  }
  for (const tool of expect.calls ?? [])
    check(`chamou ${tool}`, calledTools.has(tool), [...calledTools].join(", "));
  for (const tool of expect.avoids ?? [])
    check(`não chamou ${tool}`, !calledTools.has(tool), [...calledTools].join(", "));
  if (expect.priority)
    check(
      "prioridade",
      lastDraft?.priority === expect.priority,
      `${lastDraft?.priority ?? "sem rascunho"}`,
    );
  if (expect.ticketType)
    check("tipo", lastDraft?.type === expect.ticketType, `${lastDraft?.type ?? "sem rascunho"}`);
  if (expect.category) {
    const understood = final.trace.understood.facts.find(
      (fact) => fact.label === "Categoria",
    )?.value;
    const drafted = lastDraft ? labelCategory(lastDraft.category) : undefined;
    check(
      "categoria",
      drafted === expect.category || understood === expect.category,
      `${drafted ?? understood ?? "nenhuma"}`,
    );
  }
  if (expect.draftKind) {
    check(
      `rascunho ${expect.draftKind}`,
      run.drafts.some((draft) => draft.kind === expect.draftKind),
      run.drafts.map((draft) => draft.kind).join(", ") || "nenhum",
    );
  }
  if (expect.draftTicketRef) {
    const refs = run.drafts.flatMap((draft) => (draft.kind === "create" ? [] : [draft.ticketRef]));
    check(
      `rascunho sobre ${expect.draftTicketRef}`,
      refs.includes(expect.draftTicketRef),
      refs.join(", ") || "nenhum",
    );
  }
  if (expect.noNewTicketDraft)
    check(
      "sem chamado novo",
      createDrafts.length === 0,
      `${createDrafts.length} rascunho(s) novo(s)`,
    );
  if (expect.handoff !== undefined)
    check(
      "transferência",
      (handoff !== null) === expect.handoff,
      handoff ? handoff.reason : "não transferiu",
    );
  if (expect.handoffReason)
    check(
      "motivo da transferência",
      handoff?.reason === expect.handoffReason,
      `${handoff?.reason ?? "nenhum"}`,
    );
  for (const rule of expect.rules ?? [])
    check(`regra ${rule}`, firedRules.has(rule), [...firedRules].join(", "));
  for (const pattern of expect.mentions ?? [])
    check(`menciona ${pattern.source}`, pattern.test(agentText), agentText.slice(0, 160));
  return checks;
}
