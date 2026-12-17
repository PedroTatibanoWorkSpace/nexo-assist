import type { LanguageModelV4, LanguageModelV4CallOptions } from "@ai-sdk/provider";
import { createTool } from "@mastra/core/tools";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { modelProfile, scriptedModelId } from "../model/model-catalog";
import { createTurnRecorder } from "../turn/turn-recorder";
import { runResponder } from "./run-responder";

const failingModel = (failure: Error): LanguageModelV4 => ({
  specificationVersion: "v4",
  provider: "failing",
  modelId: "failing",
  supportedUrls: {},
  doGenerate: () => Promise.reject(failure),
  doStream: () => Promise.reject(failure),
});

const respond = (model: LanguageModelV4) =>
  runResponder({
    model,
    profile: modelProfile(scriptedModelId),
    history: [],
    context: "",
    message: "Qual o horário do suporte?",
    tools: {},
    recorder: createTurnRecorder(() => undefined),
    requiresTool: false,
  });

describe("responder failures", () => {
  it("reports a provider error as a failure instead of an empty answer", async () => {
    const outcome = await respond(failingModel(new Error("overloaded")));
    expect(outcome).toMatchObject({ status: "failed", failure: "provider_error" });
  });

  it("reports a timeout as a failure", async () => {
    const outcome = await respond(failingModel(new DOMException("timed out", "TimeoutError")));
    expect(outcome.status).toBe("failed");
  });
});

const answeringModel = (calls: LanguageModelV4CallOptions[]): LanguageModelV4 => ({
  specificationVersion: "v4",
  provider: "answering",
  modelId: "answering",
  supportedUrls: {},
  doGenerate: () => Promise.reject(new Error("not used")),
  doStream: async (options) => {
    calls.push(options);
    return {
      stream: new ReadableStream({
        start(controller) {
          controller.enqueue({ type: "stream-start", warnings: [] });
          controller.enqueue({ type: "text-start", id: "text" });
          controller.enqueue({ type: "text-delta", id: "text", delta: "Seus chamados abertos." });
          controller.enqueue({ type: "text-end", id: "text" });
          controller.enqueue({
            type: "finish",
            finishReason: { unified: "stop", raw: "end_turn" },
            usage: {
              inputTokens: { total: 10, noCache: 10, cacheRead: 0, cacheWrite: 0 },
              outputTokens: { total: 5, text: 5, reasoning: 0 },
            },
          });
          controller.close();
        },
      }),
    };
  },
});

const listMyTickets = createTool({
  id: "listMyTickets",
  description: "Lista os chamados do funcionário.",
  inputSchema: z.object({}),
  execute: async () => ({ tickets: [] }),
});

const firstToolChoice = async (modelId: string, requiresTool: boolean) => {
  const calls: LanguageModelV4CallOptions[] = [];
  await runResponder({
    model: answeringModel(calls),
    profile: modelProfile(modelId),
    history: [],
    context: "",
    message: "Qual o status do meu chamado?",
    tools: { listMyTickets },
    recorder: createTurnRecorder(() => undefined),
    requiresTool,
  });
  return calls[0]?.toolChoice;
};

describe("answers that must come from tools", () => {
  it("makes the first step call a tool when the intent is answered from data", async () => {
    expect(await firstToolChoice("claude-haiku-5-5", true)).toEqual({ type: "required" });
  });

  it("leaves the choice to the model when the intent does not need data", async () => {
    expect(await firstToolChoice("claude-haiku-5-5", false)).toEqual({ type: "auto" });
  });

  it("does not force a tool on a model that rejects it with thinking on", async () => {
    expect(await firstToolChoice("claude-sonnet-5-5", true)).toEqual({ type: "auto" });
  });
});
