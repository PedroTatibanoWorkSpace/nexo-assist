import type { Priority, TicketStatus } from "@nexo/core";
import { cn } from "../ui/class-names";

const statusColors: Record<TicketStatus, string> = {
  new: "bg-primary",
  waiting_analyst: "bg-warning",
  in_progress: "bg-primary",
  approved: "bg-success",
  resolved: "bg-[#b3b8bf]",
};

const priorityColors: Record<Priority, string> = {
  critical: "bg-danger",
  high: "bg-warning",
  medium: "bg-[#9aa0a8]",
  low: "bg-[#c6cad0]",
};

export function TicketStatusDot({ status }: { status: TicketStatus }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-1.5 shrink-0 rounded-full", statusColors[status])}
    />
  );
}

export function PriorityDot({ priority }: { priority: Priority }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-block size-1.5 shrink-0 rounded-full", priorityColors[priority])}
    />
  );
}
