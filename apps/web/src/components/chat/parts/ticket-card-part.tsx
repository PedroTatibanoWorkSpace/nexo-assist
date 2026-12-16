import type { MessagePart } from "@nexo/agent/message-parts";
import { cn } from "../../ui/class-names";
import { formatAge, formatDayAndClock } from "../format-time";
import { PriorityDot, TicketStatusDot } from "../status-dot";

type TicketCardData = Extract<MessagePart, { type: "ticket_card" }>["ticket"];

const statusTextColors: Record<TicketCardData["status"], string> = {
  new: "text-primary",
  waiting_analyst: "text-warning-text",
  in_progress: "text-primary",
  approved: "text-success-text",
  resolved: "text-subtle",
};

export function TicketCardPart({ ticket, now }: { ticket: TicketCardData; now: Date }) {
  const isOverdue = ticket.deadline?.isOverdue ?? false;
  return (
    <article
      aria-label={`Chamado ${ticket.ref}`}
      className="mt-2 rounded-xl border border-line bg-white px-5 py-4 shadow-xs"
    >
      <header className="flex items-center justify-between text-[13px]">
        <span className="text-subtle">
          Chamado <span className="mx-1 text-line">·</span>
          <span className="font-mono">{ticket.ref}</span>
        </span>
        <span
          className={cn("flex items-center gap-1.5 font-medium", statusTextColors[ticket.status])}
        >
          <TicketStatusDot status={ticket.status} />
          {ticket.statusLabel}
        </span>
      </header>
      <h3 className="mt-2 text-[17px] font-semibold text-ink">{ticket.title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-subtle">{ticket.description}</p>
      <dl className="mt-4 grid grid-cols-2 gap-y-3 border-t border-line pt-3 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-[13px] text-muted">Categoria</dt>
          <dd className="mt-0.5 text-ink">{ticket.categoryLabel}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">Prioridade</dt>
          <dd className="mt-0.5 flex items-center gap-1.5 text-ink">
            <PriorityDot priority={ticket.priority} />
            {ticket.priorityLabel}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">Aberto em</dt>
          <dd className="mt-0.5 text-ink">{formatDayAndClock(ticket.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-muted">Última atualização</dt>
          <dd className="mt-0.5">
            <span className={cn(isOverdue ? "font-medium text-warning-text" : "text-ink")}>
              {formatAge(ticket.updatedAt, now)}
            </span>
            {isOverdue ? <span className="text-subtle"> · prazo vencido</span> : null}
          </dd>
        </div>
      </dl>
    </article>
  );
}
