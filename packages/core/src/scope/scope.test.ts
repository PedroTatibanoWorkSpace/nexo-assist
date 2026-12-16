import { describe, expect, it } from "vitest";
import { buildScopeRedirect } from "./scope";

describe("R7 IT scope only", () => {
  it("redirects HR, finance and facilities to the right contact", () => {
    expect(buildScopeRedirect("hr")).toContain("RH");
    expect(buildScopeRedirect("finance")).toContain("financeiro@nexo.com.br");
    expect(buildScopeRedirect("facilities")).toContain("ramal 4100");
  });

  it("explains the IT scope for any other subject", () => {
    expect(buildScopeRedirect("other")).toMatch(/não é de TI.*só de TI/);
  });
});
