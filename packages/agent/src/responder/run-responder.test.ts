import type { LanguageModelV4 } from "@ai-sdk/provider";
import { describe, expect, it } from "vitest";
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
