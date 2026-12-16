import { ErrorCategory, ErrorDomain, MastraError } from "@mastra/core/error";
import { describe, expect, it } from "vitest";
import { classifyModelError } from "./model-failure";

describe("model failure classification", () => {
  it("tells a timeout from an invalid structured output and a provider error", () => {
    expect(classifyModelError(new DOMException("timed out", "TimeoutError"))).toBe("timeout");
    const invalid = new MastraError({
      id: "STRUCTURED_OUTPUT_SCHEMA_VALIDATION_FAILED",
      domain: ErrorDomain.AGENT,
      category: ErrorCategory.SYSTEM,
    });
    expect(classifyModelError(invalid)).toBe("invalid_output");
    expect(classifyModelError(new Error("overloaded"))).toBe("provider_error");
  });
});
