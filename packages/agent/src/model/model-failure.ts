import { MastraError } from "@mastra/core/error";

export type ModelFailure = "timeout" | "refusal" | "invalid_output" | "provider_error";

export function classifyModelError(error: unknown): ModelFailure {
  if (
    error instanceof DOMException &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return "timeout";
  }
  if (error instanceof MastraError && error.id === "STRUCTURED_OUTPUT_SCHEMA_VALIDATION_FAILED") {
    return "invalid_output";
  }
  return "provider_error";
}
