import { describe, expect, it } from "vitest";
import type { Impact } from "../ticket/ticket";
import { assessUrgency, classifyPriority, type Urgency } from "./classify-priority";
import type { Priority } from "./priority";

const noSignals = { blocksWork: null, hasWorkaround: null, sameDayCommitment: null };

const signalsFor: Record<Urgency, Parameters<typeof classifyPriority>[2]> = {
  stopped: { blocksWork: true, hasWorkaround: false, sameDayCommitment: null },
  commitment: { blocksWork: false, hasWorkaround: null, sameDayCommitment: "reunião às 14h" },
  degraded: { blocksWork: false, hasWorkaround: true, sameDayCommitment: null },
  none: noSignals,
};

describe("R8 priority matrix", () => {
  const expected: Array<[Impact, Urgency, Priority]> = [
    ["individual", "stopped", "high"],
    ["individual", "commitment", "high"],
    ["individual", "degraded", "medium"],
    ["individual", "none", "low"],
    ["team", "stopped", "critical"],
    ["team", "commitment", "high"],
    ["team", "degraded", "medium"],
    ["team", "none", "low"],
    ["company", "stopped", "critical"],
    ["company", "commitment", "high"],
    ["company", "degraded", "medium"],
    ["company", "none", "low"],
  ];

  it.each(expected)("%s affected with %s urgency is %s", (impact, urgency, priority) => {
    const type = urgency === "none" ? "REQ" : "INC";
    expect(classifyPriority(type, impact, signalsFor[urgency])).toMatchObject({
      priority,
      urgency,
    });
  });

  it("explains a same-day commitment in the reason", () => {
    const assessment = classifyPriority("INC", "individual", signalsFor.commitment);
    expect(assessment.reason).toBe("Alta: há um compromisso hoje (reunião às 14h).");
  });

  it("explains a company-wide outage as critical", () => {
    const assessment = classifyPriority("INC", "company", signalsFor.stopped);
    expect(assessment.reason).toBe("Crítica: o problema impede o trabalho e afeta toda a empresa.");
  });
});

describe("R8 urgency signals", () => {
  it("does not treat a blocked task with a workaround as stopped", () => {
    expect(assessUrgency("INC", { ...noSignals, blocksWork: true, hasWorkaround: true })).toBe(
      "degraded",
    );
  });

  it("treats an incident without signals as degraded and a request as not urgent", () => {
    expect(assessUrgency("INC", noSignals)).toBe("degraded");
    expect(assessUrgency("REQ", noSignals)).toBe("none");
  });

  it("lets a request with a same-day commitment become urgent", () => {
    expect(classifyPriority("REQ", "individual", signalsFor.commitment).priority).toBe("high");
  });
});
