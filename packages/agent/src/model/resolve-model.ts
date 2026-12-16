import { createAnthropic } from "@ai-sdk/anthropic";
import type { LanguageModelV4 } from "@ai-sdk/provider";
import { demoPlaybook } from "../testing/demo-playbook";
import { createScriptedModel } from "../testing/scripted-model";
import { type ModelProfile, modelProfile, scriptedModelId } from "./model-catalog";

export type ResolvedModel = { model: LanguageModelV4; profile: ModelProfile };

export function resolveModel(modelId: string, apiKey: string): ResolvedModel {
  const profile = modelProfile(modelId);
  if (modelId === scriptedModelId) {
    return { model: createScriptedModel(demoPlaybook), profile };
  }
  if (apiKey === "") {
    throw new Error(
      `ANTHROPIC_API_KEY is required to use ${modelId}. Set AGENT_MODEL=scripted to run without a key.`,
    );
  }
  return { model: createAnthropic({ apiKey })(modelId), profile };
}
