import { z } from "zod";
import { handoffReasons } from "../handoff/handoff";
import { queueSchema } from "../ticket/ticket";
import { intents } from "../triage/triage";
import { ruleIds } from "./rules";

export const turnActions = [
  "answered",
  "asked",
  "proposed_draft",
  "proposed_update",
  "offered_handoff",
  "handed_off",
  "redirected",
  "refused",
  "failed",
] as const;
export type TurnAction = (typeof turnActions)[number];

export const turnActionLabels: Record<TurnAction, string> = {
  answered: "Respondeu",
  asked: "Perguntou o que faltava",
  proposed_draft: "Propôs um rascunho de chamado",
  proposed_update: "Propôs atualizar um chamado",
  offered_handoff: "Ofereceu um analista",
  handed_off: "Transferiu para um analista",
  redirected: "Redirecionou para outra área",
  refused: "Recusou",
  failed: "Não conseguiu concluir",
};

export const toolStepSchema = z.object({
  tool: z.string(),
  label: z.string(),
  durationMs: z.number(),
  attempts: z.number().int(),
  outcome: z.enum(["ok", "error", "blocked"]),
  detail: z.string().nullable(),
});
export type ToolStep = z.infer<typeof toolStepSchema>;

export const decisionTraceSchema = z.object({
  version: z.literal(1),
  understood: z.object({
    intent: z.enum(intents).nullable(),
    rationale: z.string(),
    facts: z.array(z.object({ label: z.string(), value: z.string() })),
  }),
  steps: z.array(toolStepSchema),
  decision: z.object({
    proposedAction: z.enum(turnActions).nullable(),
    finalAction: z.enum(turnActions),
    handoff: z.object({ reason: z.enum(handoffReasons), queue: queueSchema }).nullable(),
    rules: z.array(z.object({ rule: z.enum(ruleIds), detail: z.string() })),
  }),
  confidence: z
    .object({
      score: z.number(),
      threshold: z.number(),
      isBelowThreshold: z.boolean(),
      components: z.array(z.object({ factor: z.string(), label: z.string(), delta: z.number() })),
    })
    .nullable(),
  usage: z.object({
    model: z.string().nullable(),
    modelCalls: z.number().int(),
    inputTokens: z.number().int(),
    outputTokens: z.number().int(),
    cacheReadTokens: z.number().int(),
    cacheWriteTokens: z.number().int(),
    costUsd: z.number(),
    latencyMs: z.number(),
  }),
  promptVersion: z.string().nullable(),
});
export type DecisionTrace = z.infer<typeof decisionTraceSchema>;
