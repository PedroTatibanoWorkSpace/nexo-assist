import { ArrowLeftRight, Bot, CheckCircle2, CircleSlash, Headset, Ticket } from "lucide-react";
import type { ConversationEventEntry } from "@/conversation/chat-contract";
import { formatClock } from "./format-time";

const icons: Record<ConversationEventEntry["kind"], typeof Ticket> = {
  transferred: ArrowLeftRight,
  assumed: Headset,
  returned: Bot,
  closed: CheckCircle2,
  ticket_created: Ticket,
  ticket_updated: Ticket,
  draft_cancelled: CircleSlash,
};

export function SystemMarker({ event }: { event: ConversationEventEntry }) {
  const Icon = icons[event.kind];
  return (
    <div role="note" className="flex items-center gap-3 py-1 text-[13px] text-muted">
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
      <span className="flex items-center gap-1.5">
        <Icon className="size-3.5" aria-hidden="true" />
        {event.detail} · {formatClock(event.createdAt)}
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-line" />
    </div>
  );
}
