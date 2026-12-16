import type { ChatMessage } from "@/conversation/chat-contract";
import { formatClock } from "./format-time";

export function AnalystMessage({ message }: { message: ChatMessage }) {
  return (
    <div className="max-w-[min(575px,92%)]">
      <p className="mb-1.5 flex items-center gap-2 text-[13px]">
        <span className="font-semibold text-ink">{message.authorName ?? "Analista"}</span>
        {message.authorQueue ? (
          <span className="rounded bg-analyst-badge px-1.5 py-0.5 text-[11px] font-medium text-success-text">
            {message.authorQueue}
          </span>
        ) : null}
        <span className="text-muted">{formatClock(message.createdAt)}</span>
      </p>
      <p className="whitespace-pre-line rounded-xl bg-analyst-bubble px-4 py-3 text-[15px] leading-relaxed text-ink">
        {message.content}
      </p>
    </div>
  );
}
