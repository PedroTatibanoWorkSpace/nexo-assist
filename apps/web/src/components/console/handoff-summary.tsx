import { handoffReasonLabels } from "@nexo/core";
import { Sparkles } from "lucide-react";
import type { ConsoleDetail } from "@/server/console/console-views";

export function HandoffSummary({ handoff }: { handoff: ConsoleDetail["handoff"] }) {
  if (!handoff.reason || !handoff.summary) {
    return null;
  }
  return (
    <aside
      aria-label="Resumo da transferência"
      className="rounded-xl border border-line bg-white px-4 py-3 shadow-xs"
    >
      <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-subtle">
        <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
        <span className="font-semibold text-ink">Resumo do agent</span>
        <span>· {handoffReasonLabels[handoff.reason]}</span>
        {handoff.confidence !== null ? (
          <span className="font-mono text-[12px]">
            · confiança {Math.round(handoff.confidence * 100)}%
          </span>
        ) : null}
        {handoff.queueLabel ? <span>· {handoff.queueLabel}</span> : null}
      </p>
      <p className="mt-1.5 text-sm leading-relaxed text-ink">{handoff.summary}</p>
    </aside>
  );
}
