import type { TicketSummary } from "@nexo/agent/message-parts";
import { ArrowLeftRight, ChevronRight, Headset } from "lucide-react";
import type { ConsoleDetail } from "@/server/console/console-views";
import { formatDay } from "../chat/format-time";
import { TicketStatusDot } from "../chat/status-dot";

export function TicketsPanel({ detail }: { detail: ConsoleDetail }) {
  const firstName = detail.employee.name.split(" ")[0];
  const { tickets } = detail;
  return (
    <aside
      aria-label={`Chamados de ${firstName}`}
      className="hidden w-[330px] shrink-0 flex-col border-l border-line bg-white xl:flex"
    >
      <header className="border-b border-line px-5 py-4">
        <h2 className="text-[17px] font-semibold text-ink">Chamados de {firstName}</h2>
        {tickets.isAvailable ? (
          <p className="text-[13px] text-subtle">
            {countOf(tickets.openCount, "aberto", "abertos")} ·{" "}
            {countOf(tickets.closedCount, "encerrado", "encerrados")}
          </p>
        ) : null}
      </header>
      {!tickets.isAvailable ? (
        <p className="m-5 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning-text">
          O sistema de chamados não respondeu agora. Atualize em instantes.
        </p>
      ) : (
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {tickets.linked ? (
            <section className="mb-6">
              <h3 className="mb-2 px-1 text-[13px] font-medium text-subtle">Desta conversa</h3>
              <article className="rounded-xl bg-surface px-4 py-3">
                <p className="flex items-center justify-between text-[13px]">
                  <span className="font-mono text-subtle">{tickets.linked.ref}</span>
                  <span className="flex items-center gap-1.5 font-medium text-warning-text">
                    <TicketStatusDot status={tickets.linked.status} />
                    {detail.status === "with_analyst"
                      ? "Em atendimento"
                      : tickets.linked.statusLabel}
                  </span>
                </p>
                <p className="mt-1 font-semibold text-ink">{tickets.linked.title}</p>
                <p className="text-[13px] text-subtle">
                  {tickets.linked.categoryLabel} · prioridade{" "}
                  {tickets.linked.priorityLabel.toLowerCase()}
                </p>
                {detail.lastEventLabel ? (
                  <p className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5 text-[13px] text-subtle">
                    {detail.status === "with_analyst" ? (
                      <Headset className="size-3.5" aria-hidden="true" />
                    ) : (
                      <ArrowLeftRight className="size-3.5" aria-hidden="true" />
                    )}
                    {detail.status === "with_analyst" && detail.assigneeName
                      ? `Assumido por ${detail.assigneeName}`
                      : detail.lastEventLabel}
                  </p>
                ) : null}
              </article>
            </section>
          ) : null}
          <section>
            <h3 className="mb-1 px-1 text-[13px] font-medium text-subtle">
              {tickets.linked ? "Outros chamados" : "Chamados"}
            </h3>
            <ul className="divide-y divide-line">
              {tickets.others.map((ticket) => (
                <TicketRow key={ticket.ref} ticket={ticket} />
              ))}
            </ul>
          </section>
        </div>
      )}
    </aside>
  );
}

function TicketRow({ ticket }: { ticket: TicketSummary }) {
  const when =
    ticket.status === "resolved"
      ? `Resolvido em ${formatDay(ticket.updatedAt)}`
      : ticket.statusLabel;
  return (
    <li className="flex items-center gap-3 px-1 py-3">
      <TicketStatusDot status={ticket.status} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-ink">{ticket.title}</span>
        <span className="text-[12px] text-subtle">
          <span className="font-mono">{ticket.ref}</span> · {when}
        </span>
      </span>
      <ChevronRight className="size-4 text-muted" aria-hidden="true" />
    </li>
  );
}

function countOf(amount: number, singular: string, plural: string): string {
  return `${amount} ${amount === 1 ? singular : plural}`;
}
