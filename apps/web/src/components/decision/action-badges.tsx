import type { ToolStep } from "@nexo/core";
import { Check, Loader2, TriangleAlert } from "lucide-react";

export function describeStep(step: ToolStep): string {
  return step.attempts > 1 ? `${step.label} (${step.attempts}ª tentativa)` : step.label;
}

export function ActionBadges({ steps, isWorking }: { steps: ToolStep[]; isWorking: boolean }) {
  const visible = steps.filter(
    (step, index) => steps.findIndex((other) => other.label === step.label) === index,
  );
  return (
    <ul
      aria-label="O que o assistente fez"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-subtle"
    >
      {visible.map((step) => (
        <li key={step.label} className="flex items-center gap-1">
          {step.outcome === "ok" ? (
            <Check className="size-3.5 text-subtle" aria-hidden="true" />
          ) : (
            <TriangleAlert className="size-3.5 text-warning" aria-hidden="true" />
          )}
          {describeStep(step)}
        </li>
      ))}
      {isWorking ? (
        <li className="flex items-center gap-1 text-muted">
          <Loader2
            className="size-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          trabalhando
        </li>
      ) : null}
    </ul>
  );
}
