import type { LanguageModelV4 } from "@ai-sdk/provider";
import { Agent, type ToolsInput } from "@mastra/core/agent";
import type { ModelMessage } from "ai";
import type { ConversationTurn } from "../conversation/conversation-turn";
import type { ModelProfile } from "../model/model-catalog";
import { classifyModelError, type ModelFailure } from "../model/model-failure";
import { emptyUsage, type ModelUsage, measureUsage } from "../model/model-usage";
import { responderInstructions } from "../prompts/responder-prompt";
import { wrapEvent, wrapMessage } from "../prompts/turn-context";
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
  requiresTool: boolean;
  signal?: AbortSignal;
};

export type ResponderOutcome =
  | { status: "ok"; text: string; usage: ModelUsage }
  | { status: "failed"; failure: ModelFailure; usage: ModelUsage };

type ResponderStep = { text: string; tools: string[] };

const toolsThatSpeak = new Set(["askOptions", "declineRequest", "requestHandoff"]);
const repeatedWordShare = 0.8;

export async function runResponder(input: ResponderInput): Promise<ResponderOutcome> {
  const agent = new Agent({
    id: "responder",
    name: "Nexo Assist",
    instructions: responderInstructions,
    model: input.model,
    tools: input.tools,
  });
  const steps: ResponderStep[] = [];
  const currentStep = (): ResponderStep => {
    const last = steps.at(-1);
    if (last) {
      return last;
    }
    const first: ResponderStep = { text: "", tools: [] };
    steps.push(first);
    return first;
  };
  const mustConsultFirst = input.requiresTool && input.profile.canRequireTool;
  let streamFailure: unknown = null;
  try {
    const stream = await agent.stream(buildMessages(input), {
      maxSteps,
      providerOptions: { anthropic: input.profile.responderOptions },
      modelSettings: { maxOutputTokens: 900 },
      abortSignal: combineSignals(input.signal, timeoutMs),
      prepareStep: ({ stepNumber }) =>
        mustConsultFirst && stepNumber === 0 ? { toolChoice: "required" } : undefined,
    });
    for await (const chunk of stream.fullStream) {
      if (chunk.type === "error") {
        streamFailure = chunk.payload.error;
      }
      if (chunk.type === "abort") {
        streamFailure = new DOMException("Responder aborted", "AbortError");
      }
      if (chunk.type === "step-start") {
        steps.push({ text: "", tools: [] });
      }
      if (chunk.type === "text-delta") {
        currentStep().text += chunk.payload.text;
      }
      if (chunk.type === "tool-call") {
        currentStep().tools.push(chunk.payload.toolName);
      }
    }
    const usage = measureUsage(
      await stream.usage,
      Math.max(1, (await stream.steps).length),
      input.profile.prices,
    );
    const finishReason = await stream.finishReason;
    if (finishReason === "content-filter") {
      return { status: "failed", failure: "refusal", usage };
    }
    if (streamFailure !== null || finishReason === "error" || finishReason === "aborted") {
      return { status: "failed", failure: classifyModelError(streamFailure), usage };
    }
    const text = composeAnswer(steps);
    input.recorder.streamText(text);
    return { status: "ok", text, usage };
  } catch (error) {
    return { status: "failed", failure: classifyModelError(error), usage: emptyUsage };
  }
}

function composeAnswer(steps: ResponderStep[]): string {
  const paragraphs: string[] = [];
  for (const step of steps) {
    if (step.tools.some((tool) => !toolsThatSpeak.has(tool))) {
      continue;
    }
    for (const paragraph of step.text.split(/\n\s*\n/).map((part) => part.trim())) {
      if (paragraph !== "" && !paragraphs.some((kept) => isRepeatOf(kept, paragraph))) {
        paragraphs.push(paragraph);
      }
    }
  }
  return paragraphs.join("\n\n");
}

function isRepeatOf(kept: string, candidate: string): boolean {
  const keptWords = wordsOf(kept);
  const candidateWords = wordsOf(candidate);
  const sharedWords = [...candidateWords].filter((word) => keptWords.has(word)).length;
  const allWords = new Set([...keptWords, ...candidateWords]).size;
  return allWords > 0 && sharedWords / allWords >= repeatedWordShare;
}

function wordsOf(text: string): Set<string> {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
}

function buildMessages(input: ResponderInput): ModelMessage[] {
  const recent = input.history.slice(-historyTurns);
  const firstEmployee = recent.findIndex((turn) => turn.role === "employee");
  const history = firstEmployee === -1 ? [] : recent.slice(firstEmployee);
  return [
    ...history.map((turn): ModelMessage => {
      if (turn.role === "employee") {
        return { role: "user", content: turn.text };
      }
      if (turn.role === "event") {
        return { role: "user", content: wrapEvent(turn.text) };
      }
      return { role: "assistant", content: turn.text };
    }),
    { role: "user", content: `${input.context}\n${wrapMessage(input.message)}` },
  ];
}
