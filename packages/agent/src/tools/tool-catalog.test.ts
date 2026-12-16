import { policy } from "@nexo/core";
import { describe, expect, it } from "vitest";

describe("R2 the model has no tool that creates or changes a ticket", () => {
  it("only exposes tools that read, compute, propose, ask or hand off", () => {
    const names = new Set(Object.values(policy.toolsByIntent).flat());
    for (const name of names) {
      expect(name).toMatch(/^(search|list|get|compute|find|propose|ask|request)[A-Z]/);
    }
  });
});
