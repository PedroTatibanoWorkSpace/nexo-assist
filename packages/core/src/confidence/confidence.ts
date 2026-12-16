import { policy } from "../policy.config";

export type ConfidenceSignals = {
  selfAssessed: number;
  isTicketReferenceAmbiguous: boolean;
  isIntentUnclear: boolean;
  hasIntentMismatch: boolean;
};

type ConfidenceFactor =
  "self_assessed" | "ambiguous_ticket_reference" | "unclear_intent" | "intent_mismatch";

export type ConfidenceComponent = {
  factor: ConfidenceFactor;
  label: string;
  delta: number;
};

export type ConfidenceAssessment = {
  score: number;
  threshold: number;
  isBelowThreshold: boolean;
  components: ConfidenceComponent[];
};

export function assessConfidence(signals: ConfidenceSignals): ConfidenceAssessment {
  const penalties = policy.confidencePenalties;
  const selfAssessed = clamp(signals.selfAssessed);
  const components: ConfidenceComponent[] = [
    { factor: "self_assessed", label: "Segurança declarada pela triagem", delta: selfAssessed },
  ];

  if (signals.isTicketReferenceAmbiguous) {
    components.push({
      factor: "ambiguous_ticket_reference",
      label: "Mais de um chamado pode ser o citado",
      delta: -penalties.ambiguousTicketReference,
    });
  }
  if (signals.isIntentUnclear) {
    components.push({
      factor: "unclear_intent",
      label: "Pedido não ficou claro",
      delta: -penalties.unclearIntent,
    });
  }
  if (signals.hasIntentMismatch) {
    components.push({
      factor: "intent_mismatch",
      label: "Triagem e resposta divergiram sobre o pedido",
      delta: -penalties.intentMismatch,
    });
  }

  const score = round(clamp(components.reduce((total, component) => total + component.delta, 0)));
  return {
    score,
    threshold: policy.confidenceThreshold,
    isBelowThreshold: score < policy.confidenceThreshold,
    components: components.map((component) => ({ ...component, delta: round(component.delta) })),
  };
}

function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
