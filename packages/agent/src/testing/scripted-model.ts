import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4StreamPart,
  LanguageModelV4Usage,
} from "@ai-sdk/provider";
import { unwrapMessage } from "../prompts/turn-context";
import type { TriageOutput } from "../triage/triage-schema";

type ScriptedToolCall = { tool: string; input: Record<string, unknown> };
type ScriptedStep = { text: string } | { text?: string; toolCalls: ScriptedToolCall[] };
export type ScriptedReply = { triage: TriageOutput; steps: ScriptedStep[] };
export type Playbook = (message: string) => ScriptedReply;

const usage: LanguageModelV4Usage = {
  inputTokens: { total: 1400, noCache: 300, cacheRead: 1100, cacheWrite: 0 },
  outputTokens: { total: 80, text: 80, reasoning: 0 },
};
const stop = { unified: "stop" as const, raw: "end_turn" };

export function createScriptedModel(playbook: Playbook): LanguageModelV4 {
  return {
    specificationVersion: "v4",
    provider: "scripted",
    modelId: "scripted",
    supportedUrls: {},
    async doGenerate(options) {
      const reply = playbook(lastEmployeeMessage(options));
      return {
        content: [{ type: "text", text: JSON.stringify(reply.triage) }],
        finishReason: stop,
        usage,
        warnings: [],
      };
    },
    async doStream(options) {
      const reply = playbook(lastEmployeeMessage(options));
      const callsMade = toolCallsMade(options);
      return { stream: toStream(nextStep(reply.steps, callsMade), callsMade) };
    },
  };
}

function lastEmployeeMessage(options: LanguageModelV4CallOptions): string {
  const lastUser = options.prompt.findLast((message) => message.role === "user");
  const text =
    lastUser?.content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n") ?? "";
  return unwrapMessage(text);
}

function toolCallsMade(options: LanguageModelV4CallOptions): number {
  const lastUserIndex = options.prompt.findLastIndex((message) => message.role === "user");
  return options.prompt
    .slice(lastUserIndex + 1)
    .flatMap((message) => (message.role === "assistant" ? message.content : []))
    .filter((part) => part.type === "tool-call").length;
}

function nextStep(steps: ScriptedStep[], callsMade: number): ScriptedStep {
  let remaining = callsMade;
  for (const step of steps) {
    if (!("toolCalls" in step) || remaining < step.toolCalls.length) {
      return step;
    }
    remaining -= step.toolCalls.length;
  }
  return { text: "" };
}

function toStream(
  step: ScriptedStep,
  firstCallNumber: number,
): ReadableStream<LanguageModelV4StreamPart> {
  const parts: LanguageModelV4StreamPart[] = [{ type: "stream-start", warnings: [] }];
  if (step.text) {
    parts.push(
      { type: "text-start", id: "text" },
      { type: "text-delta", id: "text", delta: step.text },
      { type: "text-end", id: "text" },
    );
  }
  if (!("toolCalls" in step)) {
    parts.push({ type: "finish", finishReason: stop, usage });
  } else {
    parts.push(
      ...step.toolCalls.map(
        (call, index): LanguageModelV4StreamPart => ({
          type: "tool-call",
          toolCallId: `call-${firstCallNumber + index}`,
          toolName: call.tool,
          input: JSON.stringify(call.input),
        }),
      ),
    );
    parts.push({ type: "finish", finishReason: { unified: "tool-calls", raw: "tool_use" }, usage });
  }
  return new ReadableStream({
    start(controller) {
      for (const part of parts) controller.enqueue(part);
      controller.close();
    },
  });
}
