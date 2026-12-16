"use client";

import type { DecisionTrace } from "@nexo/core";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "../ui/class-names";
import {
  Confidence,
  CostAndTime,
  Decided,
  DecisionSection,
  Steps,
  Understood,
} from "./decision-sections";

export function DecisionPanel({ trace }: { trace: DecisionTrace }) {
  const [isOpen, setOpen] = useState(false);
  const panelId = useId();
  const confidence = trace.confidence
    ? `confiança ${Math.round(trace.confidence.score * 100)}%`
    : "regra";
  const timing =
    trace.usage.modelCalls === 0
      ? "sem modelo"
      : `${(trace.usage.latencyMs / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} s`;

  return (
    <div className="mt-1.5">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setOpen((open) => !open)}
        className="group flex items-center gap-1.5 rounded-md px-1 py-0.5 text-[13px] text-muted hover:text-ink"
      >
        <ChevronDown
          className={cn(
            "size-3.5 transition-transform motion-reduce:transition-none",
            isOpen && "rotate-180",
          )}
          aria-hidden="true"
        />
        <span className="font-medium text-subtle group-hover:text-ink">
          {isOpen ? "Esconder decisão" : "Ver decisão"}
        </span>
        <span className="font-mono text-[12px] tabular-nums">
          · {confidence} · {timing}
        </span>
      </button>
      {isOpen ? (
        <div
          id={panelId}
          className="mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-xs"
        >
          <DecisionSection title="Entendi">
            <Understood trace={trace} />
          </DecisionSection>
          <DecisionSection title="Fiz">
            <Steps trace={trace} />
          </DecisionSection>
          <DecisionSection title="Decidi">
            <Decided trace={trace} />
          </DecisionSection>
          <DecisionSection title="Confiança">
            <Confidence trace={trace} />
          </DecisionSection>
          <DecisionSection title="Custo e tempo">
            <CostAndTime trace={trace} />
          </DecisionSection>
        </div>
      ) : null}
    </div>
  );
}
