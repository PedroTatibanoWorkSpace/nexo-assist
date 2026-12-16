import { Clock, Headset } from "lucide-react";
import type { ConversationState } from "@/conversation/chat-contract";
import { formatClock } from "./format-time";

export function ConversationStatusBadge({
  conversation,
}: {
  conversation: ConversationState | null;
}) {
  if (conversation?.status === "waiting_analyst") {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-warning-soft px-3 py-1 text-[13px] font-medium text-warning-text">
        <Clock className="size-3.5" aria-hidden="true" />
        Aguardando analista
        {conversation.handoffDueAt ? ` · até ${formatClock(conversation.handoffDueAt)}` : ""}
      </span>
    );
  }
  if (conversation?.status === "with_analyst") {
    return (
      <span className="flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[13px] font-medium text-primary">
        <Headset className="size-3.5" aria-hidden="true" />
        {conversation.assigneeName
          ? `${conversation.assigneeName.split(" ")[0]} está atendendo`
          : "Analista atendendo"}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 rounded-full bg-success-soft px-3 py-1 text-[13px] font-medium text-success-text">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
      Assistente online
    </span>
  );
}
