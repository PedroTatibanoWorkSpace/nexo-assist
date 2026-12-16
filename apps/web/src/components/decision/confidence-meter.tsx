import type { DecisionTrace } from "@nexo/core";
import { cn } from "../ui/class-names";

const percent = (value: number) => `${Math.round(value * 100)}%`;

export function ConfidenceMeter({
  confidence,
}: {
  confidence: NonNullable<DecisionTrace["confidence"]>;
}) {
  const base =
    confidence.components.find((component) => component.factor === "self_assessed")?.delta ?? 0;
  const penalties = confidence.components.filter(
    (component) => component.factor !== "self_assessed",
  );
  const isLow = confidence.isBelowThreshold;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span
          className={cn(
            "font-mono text-2xl tabular-nums",
            isLow ? "text-warning-text" : "text-ink",
          )}
        >
          {percent(confidence.score)}
        </span>
        <span className="text-[13px] text-muted">
          limiar {percent(confidence.threshold)} ·{" "}
          {isLow ? "abaixo: chama um analista" : "acima: o agent segue"}
        </span>
      </div>

      <div
        role="img"
        aria-label={`Confiança ${percent(confidence.score)}, limiar ${percent(confidence.threshold)}`}
        className="relative mt-2 h-2.5 rounded-full bg-[#e9ecf0]"
      >
        <div
          className={cn(
            "absolute inset-y-0 left-0 rounded-full",
            isLow ? "bg-warning" : "bg-primary",
          )}
          style={{ width: percent(confidence.score) }}
        />
        {confidence.score < base ? (
          <div
            className="absolute inset-y-0 rounded-r-full bg-[repeating-linear-gradient(135deg,#f3c9cb_0_4px,#fbe7e8_4px_8px)]"
            style={{ left: percent(confidence.score), width: percent(base - confidence.score) }}
          />
        ) : null}
        <div
          aria-hidden="true"
          className="absolute -inset-y-1 w-0.5 rounded-full bg-ink"
          style={{ left: `calc(${percent(confidence.threshold)} - 1px)` }}
        />
      </div>

      <ul className="mt-3 space-y-1 text-[13px]">
        <li className="flex justify-between gap-4">
          <span className="text-subtle">Segurança declarada pela triagem</span>
          <span className="font-mono tabular-nums text-ink">{percent(base)}</span>
        </li>
        {penalties.map((penalty) => (
          <li key={penalty.factor} className="flex justify-between gap-4">
            <span className="text-subtle">{penalty.label}</span>
            <span className="font-mono tabular-nums text-danger">
              −{percent(Math.abs(penalty.delta))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
