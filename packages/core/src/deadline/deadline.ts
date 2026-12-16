import { policy } from "../policy.config";
import type { Priority } from "../priority/priority";
import type { Ticket } from "../ticket/ticket";
import type { BusinessHours } from "./business-hours";
import { addResponseTime, describeResponseTime } from "./response-time";

const businessHours: BusinessHours = { timeZone: policy.timeZone, ...policy.businessHours };

export type Deadline =
  | { clock: "running"; dueAt: Date; isOverdue: boolean; responseTime: string }
  | { clock: "paused" | "stopped" };

export function computeDueAt(from: Date, priority: Priority): Date {
  return addResponseTime(from, policy.responseTimes[priority], businessHours);
}

export function computeHandoffDueAt(from: Date): Date {
  return addResponseTime(from, policy.handoffResponseTime, businessHours);
}

export function describePriorityResponseTime(priority: Priority): string {
  return describeResponseTime(policy.responseTimes[priority]);
}

export function assessDeadline(
  ticket: Pick<Ticket, "priority" | "status" | "createdAt" | "lastResponseAt">,
  now: Date,
): Deadline {
  if (ticket.status === "resolved") {
    return { clock: "stopped" };
  }
  if (!isClockRunning(ticket.status)) {
    return { clock: "paused" };
  }
  const dueAt = computeDueAt(ticket.lastResponseAt ?? ticket.createdAt, ticket.priority);
  return {
    clock: "running",
    dueAt,
    isOverdue: now.getTime() > dueAt.getTime(),
    responseTime: describePriorityResponseTime(ticket.priority),
  };
}

function isClockRunning(status: Ticket["status"]): boolean {
  return policy.slaRunningStatuses.some((running) => running === status);
}

export function describeHandoffResponseTime(): string {
  return describeResponseTime(policy.handoffResponseTime);
}
