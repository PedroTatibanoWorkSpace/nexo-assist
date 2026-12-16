import type { TicketSummary } from "@nexo/agent/message-parts";
import { cn } from "../../ui/class-names";
import { formatDay } from "../format-time";
import { TicketStatusDot } from "../status-dot";

type TicketChoicePartProps = {
  tickets: TicketSummary[];
  chosenRef: string | null;
  isActive: boolean;
  onChoose: (ticket: TicketSummary) => void;
};

export function TicketChoicePart({
  tickets,
  chosenRef,
  isActive,
  onChoose,
}: TicketChoicePartProps) {
  return (
    <ul
      aria-label="Seus chamados"
      className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white shadow-xs"
    >
      {tickets.map((ticket) => {
        const isChosen = ticket.ref === chosenRef;
        return (
          <li key={ticket.ref}>
            <button
              type="button"
              disabled={!isActive}
              aria-pressed={isChosen}
              onClick={() => onChoose(ticket)}
              className={cn(
                "flex w-full items-center gap-3 px-4 py-3 text-left text-[15px] transition-colors",
                isChosen ? "bg-surface" : isActive && "hover:bg-surface",
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "grid size-4 shrink-0 place-items-center rounded-full border",
                  isChosen ? "border-primary bg-primary" : "border-[#c6cad0] bg-white",
                )}
              >
                {isChosen ? <span className="size-1.5 rounded-full bg-white" /> : null}
              </span>
              <span className="w-[76px] shrink-0 font-mono text-[13px] text-subtle">
                {ticket.ref}
              </span>
              <span className="min-w-0 flex-1 truncate text-ink">{ticket.title}</span>
              <span className="flex shrink-0 items-center gap-1.5 text-[13px] text-subtle">
                <TicketStatusDot status={ticket.status} />
                {ticket.statusLabel}
              </span>
              <span className="w-12 shrink-0 text-right text-[13px] text-muted">
                {formatDay(ticket.updatedAt)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
