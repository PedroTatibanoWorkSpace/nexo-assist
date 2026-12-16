import { describe, expect, it } from "vitest";
import { assessDeadline, computeDueAt, computeHandoffDueAt } from "./deadline";

const at = (localTime: string) => new Date(`${localTime}-03:00`);

describe("R8 deadline in business hours", () => {
  it("keeps a high priority deadline within the same business day", () => {
    expect(computeDueAt(at("2026-12-16T09:43:00"), "high")).toEqual(at("2026-12-16T13:43:00"));
  });

  it("carries the remainder of a ticket opened at 17:50 on Friday to Monday", () => {
    expect(computeDueAt(at("2026-12-18T17:50:00"), "high")).toEqual(at("2026-12-21T11:50:00"));
  });

  it("ends exactly at closing time when the hours fit the day", () => {
    expect(computeDueAt(at("2026-12-16T14:00:00"), "high")).toEqual(at("2026-12-16T18:00:00"));
  });

  it("starts counting at opening time when the ticket arrives before business hours", () => {
    expect(computeDueAt(at("2026-12-15T06:30:00"), "high")).toEqual(at("2026-12-15T12:00:00"));
  });

  it("starts counting on Monday when the ticket arrives on the weekend", () => {
    expect(computeDueAt(at("2026-12-19T10:00:00"), "high")).toEqual(at("2026-12-21T12:00:00"));
  });

  it("counts business days across the weekend", () => {
    expect(computeDueAt(at("2026-12-16T14:20:00"), "medium")).toEqual(at("2026-12-21T14:20:00"));
    expect(computeDueAt(at("2026-12-16T14:20:00"), "low")).toEqual(at("2026-12-23T14:20:00"));
  });

  it("counts critical tickets in wall-clock hours, including nights and weekends", () => {
    expect(computeDueAt(at("2026-12-19T03:00:00"), "critical")).toEqual(at("2026-12-19T04:00:00"));
  });

  it("gives a handoff two business hours", () => {
    expect(computeHandoffDueAt(at("2026-12-16T10:05:00"))).toEqual(at("2026-12-16T12:05:00"));
  });
});

describe("R8 overdue tickets", () => {
  const ticket = {
    priority: "high" as const,
    status: "waiting_analyst" as const,
    createdAt: at("2026-12-16T09:00:00"),
    lastResponseAt: null,
  };

  it("is not overdue at the exact deadline", () => {
    expect(assessDeadline(ticket, at("2026-12-16T13:00:00"))).toMatchObject({
      clock: "running",
      isOverdue: false,
    });
  });

  it("is overdue one millisecond after the deadline", () => {
    const justAfter = new Date(at("2026-12-16T13:00:00").getTime() + 1);
    expect(assessDeadline(ticket, justAfter)).toMatchObject({ clock: "running", isOverdue: true });
  });

  it("restarts the clock at the last response", () => {
    const answered = { ...ticket, lastResponseAt: at("2026-12-16T12:00:00") };
    expect(assessDeadline(answered, at("2026-12-16T14:00:00"))).toMatchObject({
      dueAt: at("2026-12-16T16:00:00"),
      isOverdue: false,
    });
  });

  it("describes the response time of the priority", () => {
    const slow = { ...ticket, priority: "medium" as const };
    expect(assessDeadline(slow, at("2026-12-16T10:00:00"))).toMatchObject({
      responseTime: "3 dias úteis",
    });
  });

  it("pauses the clock while an approved request waits for delivery", () => {
    expect(assessDeadline({ ...ticket, status: "approved" }, at("2027-01-30T10:00:00"))).toEqual({
      clock: "paused",
    });
  });

  it("stops the clock once the ticket is resolved", () => {
    expect(assessDeadline({ ...ticket, status: "resolved" }, at("2027-01-30T10:00:00"))).toEqual({
      clock: "stopped",
    });
  });
});
