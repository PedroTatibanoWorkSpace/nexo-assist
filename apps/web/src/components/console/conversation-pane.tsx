import type { ConsoleDetail } from "@/server/console/console-views";
import { SystemMarker } from "../chat/system-marker";
import { ConsoleMessage } from "./console-message";
import { ConversationActions, ConversationFooter } from "./conversation-footer";
import { HandoffSummary } from "./handoff-summary";
import { PersonAvatar } from "./person-avatar";

const statusBadges: Record<ConsoleDetail["status"], { label: string; tone: string }> = {
  waiting_analyst: { label: "Aguardando atendente", tone: "bg-warning-soft text-warning-text" },
  with_analyst: { label: "Em atendimento", tone: "bg-primary-soft text-primary" },
  agent: { label: "Com o agent", tone: "bg-success-soft text-success-text" },
  closed: { label: "Encerrada", tone: "bg-surface text-subtle" },
};

export function ConversationPane({ detail }: { detail: ConsoleDetail }) {
  const badge = statusBadges[detail.status];
  return (
    <section
      aria-label={`Conversa com ${detail.employee.name}`}
      className="flex min-w-0 flex-1 flex-col bg-canvas"
    >
      <header className="flex h-[68px] shrink-0 items-center gap-3 border-b border-line bg-white px-5">
        <PersonAvatar name={detail.employee.name} size="sm" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-ink">{detail.employee.name}</h2>
          <p className="truncate text-[13px] text-subtle">
            {detail.status === "closed" ? "offline" : "online"} · {detail.employee.department}
            {detail.linkedTicketRef ? ` · ${detail.linkedTicketRef}` : ""}
          </p>
        </div>
        <ConversationActions detail={detail} />
        {detail.status === "with_analyst" && detail.isMine ? null : (
          <span className={`rounded-full px-3 py-1 text-[13px] font-medium ${badge.tone}`}>
            {badge.label}
          </span>
        )}
      </header>
      <div className="flex-1 overflow-y-auto px-8 py-6">
        <div className="mx-auto flex max-w-[720px] flex-col gap-4">
          {detail.status === "waiting_analyst" || detail.status === "with_analyst" ? (
            <HandoffSummary handoff={detail.handoff} />
          ) : null}
          {detail.timeline.map((entry) =>
            entry.kind === "event" ? (
              <SystemMarker key={`event-${entry.event.id}`} event={entry.event} />
            ) : (
              <ConsoleMessage
                key={entry.message.id}
                message={entry.message}
                drafts={detail.drafts}
              />
            ),
          )}
        </div>
      </div>
      <ConversationFooter detail={detail} />
    </section>
  );
}
