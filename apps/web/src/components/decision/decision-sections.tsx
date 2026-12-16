import {
  type DecisionTrace,
  handoffReasonLabels,
  intentLabels,
  labelQueue,
  rules,
  turnActionLabels,
} from "@nexo/core";
import { ArrowRight, Check, CircleSlash, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../ui/class-names";
import { describeStep } from "./action-badges";
import { ConfidenceMeter } from "./confidence-meter";

export function DecisionSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-3 border-t border-line px-5 py-4 first:border-t-0 sm:grid-cols-[112px_1fr]">
      <h4 className="text-[13px] font-semibold tracking-wide text-ink">{title}</h4>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Understood({ trace }: { trace: DecisionTrace }) {
  const { intent, rationale, facts } = trace.understood;
  return (
    <>
      <p className="text-sm text-ink">
        <span className="font-medium">{intent ? intentLabels[intent] : "Sem triagem"}</span>
        <span className="text-subtle"> · {rationale}</span>
      </p>
      {facts.length > 0 ? (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
          {facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-muted">{fact.label}</dt>
              <dd className="text-ink">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}

const outcomeIcons = {
  ok: <Check className="size-3.5 text-success-text" aria-label="concluído" />,
  error: <TriangleAlert className="size-3.5 text-danger" aria-label="falhou" />,
  blocked: <CircleSlash className="size-3.5 text-warning-text" aria-label="barrado por regra" />,
};

export function Steps({ trace }: { trace: DecisionTrace }) {
  if (trace.steps.length === 0) {
    return (
      <p className="text-sm text-subtle">
        Nenhuma ferramenta: a decisão saiu da triagem e das regras.
      </p>
    );
  }
  const longest = Math.max(...trace.steps.map((step) => step.durationMs), 1);
  return (
    <ol className="space-y-2">
      {trace.steps.map((step) => (
        <li key={`${step.label}-${step.durationMs}-${step.detail}`} className="text-sm">
          <div className="flex items-center gap-2">
            {outcomeIcons[step.outcome]}
            <span className="text-ink">{describeStep(step)}</span>
            <span className="ml-auto flex items-center gap-2 font-mono text-[12px] tabular-nums text-muted">
              {step.attempts === 0 ? "regra" : `${step.durationMs} ms`}
              <span
                aria-hidden="true"
                className="h-1 w-16 overflow-hidden rounded-full bg-[#e9ecf0]"
              >
                <span
                  className={cn(
                    "block h-full rounded-full",
                    step.attempts > 1 ? "bg-warning" : "bg-[#9fb7d3]",
                  )}
                  style={{ width: `${Math.max(4, (step.durationMs / longest) * 100)}%` }}
                />
              </span>
            </span>
          </div>
          {step.detail ? (
            <p className="mt-0.5 pl-5.5 text-[13px] text-subtle">{step.detail}</p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

export function Decided({ trace }: { trace: DecisionTrace }) {
  const { proposedAction, finalAction, handoff } = trace.decision;
  const wasCorrected = proposedAction !== null && proposedAction !== finalAction;
  return (
    <>
      <p className="text-sm font-medium text-ink">
        {turnActionLabels[finalAction]}
        {handoff ? (
          <span className="font-normal text-subtle">
            {" "}
            · {handoffReasonLabels[handoff.reason]} · {labelQueue(handoff.queue)}
          </span>
        ) : null}
      </p>
      {wasCorrected ? (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 rounded-lg bg-warning-soft px-3 py-2 text-[13px] text-warning-text">
          O modelo propôs{" "}
          <strong className="font-semibold">
            {turnActionLabels[proposedAction].toLowerCase()}
          </strong>
          <ArrowRight className="size-3.5" aria-label="e" />a regra decidiu{" "}
          <strong className="font-semibold">{turnActionLabels[finalAction].toLowerCase()}</strong>
        </p>
      ) : null}
      {trace.decision.rules.length > 0 ? (
        <ul className="mt-3 space-y-1.5">
          {trace.decision.rules.map((firing) => (
            <li
              key={`${firing.rule}-${firing.detail}`}
              className="grid grid-cols-[44px_1fr] gap-2 text-[13px]"
            >
              <span className="h-fit rounded-md bg-ink px-1.5 py-0.5 text-center font-mono text-[11px] font-medium text-white">
                {firing.rule}
              </span>
              <span>
                <span className="font-medium text-ink">{rules[firing.rule]}</span>
                <span className="text-subtle"> · {firing.detail}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

export function Confidence({ trace }: { trace: DecisionTrace }) {
  return trace.confidence ? (
    <ConfidenceMeter confidence={trace.confidence} />
  ) : (
    <p className="text-sm text-subtle">
      Sem cálculo de confiança: decidido por regra antes do modelo.
    </p>
  );
}

const usd = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 4,
  maximumFractionDigits: 5,
});
const integer = new Intl.NumberFormat("pt-BR");

export function CostAndTime({ trace }: { trace: DecisionTrace }) {
  const { usage } = trace;
  const metrics: Array<[string, string]> = [
    ["Custo", usd.format(usage.costUsd)],
    [
      "Tempo",
      `${(usage.latencyMs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`,
    ],
    ["Chamadas", integer.format(usage.modelCalls)],
    ["Entrada", integer.format(usage.inputTokens)],
    ["Cache lido", integer.format(usage.cacheReadTokens)],
    ["Saída", integer.format(usage.outputTokens)],
  ];
  return (
    <>
      <dl className="grid grid-cols-3 gap-x-4 gap-y-2">
        {metrics.map(([label, value]) => (
          <div key={label}>
            <dt className="text-[12px] text-muted">{label}</dt>
            <dd className="font-mono text-sm tabular-nums text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 font-mono text-[11px] text-muted">
        {usage.model} · {trace.promptVersion}
      </p>
    </>
  );
}
