import type { LanguageModelV4 } from "@ai-sdk/provider";
import { Agent, type ToolsInput } from "@mastra/core/agent";
import type { ModelMessage } from "ai";
import type { ConversationTurn } from "../conversation/conversation-turn";
import type { ModelProfile } from "../model/model-catalog";
import { classifyModelError, type ModelFailure } from "../model/model-failure";
import { emptyUsage, type ModelUsage, measureUsage } from "../model/model-usage";
import { responderInstructions } from "../prompts/responder-prompt";
import { wrapMessage } from "../prompts/turn-context";
import { combineSignals } from "../triage/run-triage";
import type { TurnRecorder } from "../turn/turn-recorder";

const historyTurns = 8;
const maxSteps = 6;
const timeoutMs = 45_000;

export type ResponderInput = {
  model: LanguageModelV4;
  profile: ModelProfile;
  history: ConversationTurn[];
  context: string;
  message: string;
  tools: ToolsInput;
  recorder: TurnRecorder;
  signal?: AbortSignal;
};

export type ResponderOutcome =
  | { status: "ok"; text: string; usage: ModelUsage }
  | { status: "failed"; failure: ModelFailure; text: string; usage: ModelUsage };

export async function runResponder(input: ResponderInput): Promise<ResponderOutcome> {
  const agent = new Agent({
    id: "responder",
    name: "Nexo Assist",
    instructions: responderInstructions,
    model: input.model,
    tools: input.tools,
  });
  let text = "";
  let isNewStep = false;
  let streamFailure: unknown = null;
  try {
    const stream = await agent.stream(buildMessages(input), {
      maxSteps,
      providerOptions: { anthropic: input.profile.responderOptions },
      modelSettings: { maxOutputTokens: 900 },
      abortSignal: combineSignals(input.signal, timeoutMs),
    });
    for await (const chunk of stream.fullStream) {
      if (chunk.type === "error") {
        streamFailure = chunk.payload.error;
      }
      if (chunk.type === "abort") {
        streamFailure = new DOMException("Responder aborted", "AbortError");
      }
      if (chunk.type === "step-start") {
        isNewStep = text.length > 0;
      }
      if (chunk.type === "text-delta") {
        const delta = isNewStep ? `\n\n${chunk.payload.text.trimStart()}` : chunk.payload.text;
        isNewStep = false;
        text += delta;
        input.recorder.streamText(delta);
      }
    }
    const steps = await stream.steps;
    const usage = measureUsage(await stream.usage, Math.max(1, steps.length), input.profile.prices);
    const finishReason = await stream.finishReason;
    if (finishReason === "content-filter") {
      return { status: "failed", failure: "refusal", text, usage };
    }
    if (streamFailure !== null || finishReason === "error" || finishReason === "aborted") {
      return { status: "failed", failure: classifyModelError(streamFailure), text, usage };
    }
    return { status: "ok", text: text.trim(), usage };
  } catch (error) {
    return { status: "failed", failure: classifyModelError(error), text, usage: emptyUsage };
  }
}

function buildMessages(input: ResponderInput): ModelMessage[] {
  const recent = input.history.slice(-historyTurns);
  const firstEmployee = recent.findIndex((turn) => turn.role === "employee");
  const history = firstEmployee === -1 ? [] : recent.slice(firstEmployee);
  return [
    ...history.map(
      (turn): ModelMessage =>
        turn.role === "employee"
          ? { role: "user", content: turn.text }
          : { role: "assistant", content: turn.text },
    ),
    { role: "user", content: `${input.context}\n${wrapMessage(input.message)}` },
  ];
}
