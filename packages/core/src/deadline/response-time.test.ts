import { describe, expect, it } from "vitest";
import { describeResponseTime } from "./response-time";

describe("R8 response time labels", () => {
  it("describes each unit the way the service desk talks", () => {
    expect(describeResponseTime({ amount: 1, unit: "hours" })).toBe("1 h");
    expect(describeResponseTime({ amount: 4, unit: "business_hours" })).toBe("4 h úteis");
    expect(describeResponseTime({ amount: 1, unit: "business_days" })).toBe("1 dia útil");
    expect(describeResponseTime({ amount: 3, unit: "business_days" })).toBe("3 dias úteis");
  });
});
