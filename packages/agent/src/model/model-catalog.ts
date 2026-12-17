export type ModelPrices = {
  inputPerMillion: number;
  outputPerMillion: number;
  cacheReadPerMillion: number;
  cacheWritePerMillion: number;
};

type CallOptions = {
  thinking: { type: "disabled" } | { type: "between_tools" };
  effort: "low" | "medium" | "high";
  cacheControl?: { type: "ephemeral" };
  structuredOutputMode?: "outputFormat";
};

export type ModelProfile = {
  id: string;
  label: string;
  prices: ModelPrices;
  triageOptions: CallOptions;
  responderOptions: CallOptions;
  canRequireTool: boolean;
};

const cacheControl = { type: "ephemeral" } as const;

export const scriptedModelId = "scripted";

export const modelCatalog: Record<string, ModelProfile> = {
  [scriptedModelId]: {
    id: scriptedModelId,
    label: "Modelo roteirizado",
    prices: {
      inputPerMillion: 0,
      outputPerMillion: 0,
      cacheReadPerMillion: 0,
      cacheWritePerMillion: 0,
    },
    triageOptions: {
      thinking: { type: "disabled" },
      effort: "low",
      structuredOutputMode: "outputFormat",
    },
    responderOptions: { thinking: { type: "disabled" }, effort: "low", cacheControl },
    canRequireTool: true,
  },
  "claude-haiku-5-5": {
    id: "claude-haiku-5-5",
    label: "Claude Haiku 5.5",
    prices: {
      inputPerMillion: 0.1,
      outputPerMillion: 0.5,
      cacheReadPerMillion: 0.01,
      cacheWritePerMillion: 0.125,
    },
    triageOptions: {
      thinking: { type: "disabled" },
      effort: "low",
      structuredOutputMode: "outputFormat",
    },
    responderOptions: { thinking: { type: "disabled" }, effort: "low", cacheControl },
    canRequireTool: true,
  },
  "claude-sonnet-5-5": {
    id: "claude-sonnet-5-5",
    label: "Claude Sonnet 5.5",
    prices: {
      inputPerMillion: 2,
      outputPerMillion: 10,
      cacheReadPerMillion: 0.2,
      cacheWritePerMillion: 2.5,
    },
    triageOptions: {
      thinking: { type: "between_tools" },
      effort: "low",
      structuredOutputMode: "outputFormat",
    },
    responderOptions: { thinking: { type: "between_tools" }, effort: "low", cacheControl },
    canRequireTool: false,
  },
};

export class UnknownModelError extends Error {
  constructor(readonly modelId: string) {
    super(`No price or settings for model ${modelId}. Add it to the model catalog.`);
    this.name = "UnknownModelError";
  }
}

export function modelProfile(modelId: string): ModelProfile {
  const profile = modelCatalog[modelId];
  if (profile === undefined) {
    throw new UnknownModelError(modelId);
  }
  return profile;
}
