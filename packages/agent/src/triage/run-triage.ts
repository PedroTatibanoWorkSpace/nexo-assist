import type { LanguageModelV4 } from "@ai-sdk/provider";
import { Agent } from "@mastra/core/agent";
import type { Triage } from "@nexo/core";
import type { ConversationTurn } from "../conversation/conversation-turn";
import type { ModelProfile } from "../model/model-catalog";
import { classifyModelError, type ModelFailure } from "../model/model-failure";
import { emptyUsage, type ModelUsage, measureUsage } from "../model/model-usage";
import { stampPrompt } from "../prompts/prompt-version";
import { triageInstructions } from "../prompts/triage-prompt";
import { renderTurnContext, wrapMessage } from "../prompts/turn-context";
import type { Requester } from "../tools/tool-context";
import { type TriageOutput, triageOutputSchema } from "./triage-schema";

export const triagePromptVersion = stampPrompt("triage", triageInstructions);

const historyTurns = 8;
const speakerLabels: Record<ConversationTurn["role"], string> = {
  employee: "Funcionário",
  agent: "Assistente",
  analyst: "Analista",
  event: "Sistema",
};
const timeoutMs = 20_000;

export type TriageInput = {
  model: LanguageModelV4;
  profile: ModelProfile;
  requester: Requester;
  history: ConversationTurn[];
  summary: string;
  message: string;
  now: Date;
  signal?: AbortSignal;
};

export type TriageOutcome =
  | { status: "ok"; triage: Triage; usage: ModelUsage; latencyMs: number }
  | { status: "failed"; failure: ModelFailure; usage: ModelUsage; latencyMs: number };

export async function runTriage(input: TriageInput): Promise<TriageOutcome> {
  const startedAt = performance.now();
  const latency = () => Math.round(performance.now() - startedAt);
  const agent = new Agent({
    id: "triage",
    name: "Triagem",
    instructions: triageInstructions,
    model: input.model,
  });
  try {
    const result = await agent.generate(renderRequest(input), {
      structuredOutput: { schema: triageOutputSchema },
      providerOptions: { anthropic: input.profile.triageOptions },
      modelSettings: { maxOutputTokens: 800 },
      abortSignal: combineSignals(input.signal, timeoutMs),
    });
    const usage = measureUsage(result.usage, 1, input.profile.prices);
    const parsed = triageOutputSchema.safeParse(result.object);
    if (!parsed.success) {
      return {
        status: "failed",
        failure: result.finishReason === "content-filter" ? "refusal" : "invalid_output",
        usage,
        latencyMs: latency(),
      };
    }
    return { status: "ok", triage: toTriage(parsed.data), usage, latencyMs: latency() };
  } catch (error) {
    return {
      status: "failed",
      failure: classifyModelError(error),
      usage: emptyUsage,
      latencyMs: latency(),
    };
  }
}

function renderRequest(input: TriageInput): string {
  const transcript = input.history
    .slice(-historyTurns)
    .map((turn) => `${speakerLabels[turn.role]}: ${turn.text}`)
    .join("\n");
  return [
    `<conversa>\n${transcript || "(sem mensagens anteriores)"}\n</conversa>`,
    renderTurnContext(input.requester, input.summary, input.now),
    wrapMessage(input.message),
  ].join("\n");
}

function toTriage(output: TriageOutput): Triage {
  return {
    intent: output.intent,
    ticketRef: output.ticketRef,
    category: output.category,
    type: output.type,
    affected: output.affected,
    urgency: {
      blocksWork: output.blocksWork,
      hasWorkaround: output.hasWorkaround,
      sameDayCommitment: output.sameDayCommitment,
    },
    outOfScopeArea: output.outOfScopeArea,
    selfConfidence: output.selfConfidence,
    rationale: output.rationale,
    conversationSummary: output.conversationSummary,
  };
}

export function combineSignals(signal: AbortSignal | undefined, timeout: number): AbortSignal {
  const deadline = AbortSignal.timeout(timeout);
  return signal ? AbortSignal.any([signal, deadline]) : deadline;
}
