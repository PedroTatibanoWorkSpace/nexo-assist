import type { MessagePart } from "@nexo/agent/message-parts";
import { CheckCheck } from "lucide-react";
import type { ChatMessage, DraftStatus } from "@/conversation/chat-contract";
import { formatClock } from "../chat/format-time";
import { DecisionPanel } from "../decision/decision-panel";

export function ConsoleMessage({
  message,
  drafts,
}: {
  message: ChatMessage;
  drafts: Record<string, DraftStatus>;
}) {
  if (message.role === "employee") {
    return (
      <div className="flex">
        <p className="max-w-[75%] whitespace-pre-line rounded-xl bg-white px-3.5 py-2.5 text-[15px] text-ink shadow-xs">
          {message.content}
          <time className="ml-2 align-bottom text-[11px] text-muted">
            {formatClock(message.createdAt)}
          </time>
        </p>
      </div>
    );
  }
  const isAgent = message.role === "agent";
  return (
    <div className="flex flex-col items-end">
      <p className="mb-1 flex items-center gap-1.5 text-[12px]">
        <span className="font-semibold text-ink">
          {isAgent ? "Nexo Assist" : (message.authorName ?? "Analista")}
        </span>
        <span
          className={
            isAgent
              ? "rounded bg-ai-badge px-1.5 py-0.5 text-[10px] font-semibold text-primary"
              : "rounded bg-analyst-badge px-1.5 py-0.5 text-[10px] font-semibold text-success-text"
          }
        >
          {isAgent ? "IA" : (message.authorQueue ?? "Analista")}
        </span>
      </p>
      <div
        className={`max-w-[75%] rounded-xl px-3.5 py-2.5 text-[15px] text-ink ${isAgent ? "bg-agent-bubble" : "bg-analyst-bubble"}`}
      >
        <p className="whitespace-pre-line">{message.content}</p>
        {message.parts.length > 0 ? (
          <ul className="mt-1.5 space-y-0.5 text-[12px] text-subtle">
            {message.parts.map((part) => (
              <li key={describePart(part, drafts)}>{describePart(part, drafts)}</li>
            ))}
          </ul>
        ) : null}
        <span className="mt-1 flex items-center justify-end gap-1 text-[11px] text-muted">
          {formatClock(message.createdAt)}
          <CheckCheck className="size-3.5 text-primary" aria-hidden="true" />
        </span>
      </div>
      {message.trace ? (
        <div className="w-full max-w-[75%]">
          <DecisionPanel trace={message.trace} />
        </div>
      ) : null}
    </div>
  );
}

function describePart(part: MessagePart, drafts: Record<string, DraftStatus>): string {
  switch (part.type) {
    case "options":
      return `Opções: ${part.options.join(" / ")}`;
    case "ticket_choice":
      return `Pediu para escolher: ${part.tickets.map((ticket) => ticket.ref).join(", ")}`;
    case "ticket_card":
      return `Mostrou o card do ${part.ticket.ref}`;
    case "articles":
      return `Central de ajuda: ${part.articles.map((article) => article.title).join(", ")}`;
    case "draft": {
      const status = drafts[part.draftId];
      const state =
        status?.status === "confirmed"
          ? `virou ${status.ticketRef}`
          : status?.status === "cancelled"
            ? "cancelado"
            : "aguardando confirmação";
      return `Rascunho ${part.draftId}: ${state}`;
    }
  }
}
