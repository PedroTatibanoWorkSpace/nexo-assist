"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import type { ConsoleListItem } from "@/server/console/console-views";
import { formatClock, formatDay } from "../chat/format-time";
import { cn } from "../ui/class-names";
import { PersonAvatar } from "./person-avatar";
import { StatusLine } from "./status-line";

const filters = [
  { id: "all", label: "Todas", matches: () => true },
  { id: "for_me", label: "Para você", matches: (item: ConsoleListItem) => item.isForMe },
  {
    id: "with_agent",
    label: "Com o agent",
    matches: (item: ConsoleListItem) => item.status === "agent",
  },
  { id: "mine", label: "Minhas", matches: (item: ConsoleListItem) => item.isMine },
] as const;

type FilterId = (typeof filters)[number]["id"];

export function ConversationList({
  items,
  selectedId,
  now,
}: {
  items: ConsoleListItem[];
  selectedId: string | null;
  now: string;
}) {
  const [filter, setFilter] = useState<FilterId>("all");
  const [query, setQuery] = useState("");
  const active = filters.find((candidate) => candidate.id === filter) ?? filters[0];
  const visible = items.filter(
    (item) => active.matches(item) && item.searchText.includes(query.trim().toLowerCase()),
  );
  const today = formatDay(now);

  return (
    <section
      aria-label="Conversas"
      className="flex w-[350px] shrink-0 flex-col border-r border-line bg-white"
    >
      <header className="space-y-3 px-4 pt-5 pb-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold text-ink">Conversas</h1>
          <span className="flex items-center gap-1.5 rounded-full bg-success-soft px-2.5 py-1 text-[13px] font-medium text-success-text">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
            Disponível
          </span>
        </div>
        <label className="flex h-10 items-center gap-2 rounded-xl bg-surface px-3 text-sm focus-within:ring-2 focus-within:ring-primary-line">
          <Search className="size-4 text-muted" aria-hidden="true" />
          <span className="sr-only">Pesquisar</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Pesquisar conversa ou chamado"
            className="flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
          />
        </label>
        <div role="tablist" aria-label="Filtros" className="flex gap-1">
          {filters.map((candidate) => {
            const count = items.filter(candidate.matches).length;
            const isActive = candidate.id === filter;
            return (
              <button
                key={candidate.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setFilter(candidate.id)}
                className={cn(
                  "h-7 whitespace-nowrap rounded-lg px-2 text-[13px] font-medium",
                  isActive
                    ? "bg-primary-soft text-primary"
                    : "bg-surface text-subtle hover:text-ink",
                )}
              >
                {candidate.label}
                {candidate.id !== "all" ? (
                  <span className="ml-1.5 tabular-nums">{count}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </header>
      <ul className="flex-1 overflow-y-auto px-2 pb-4">
        {visible.length === 0 ? (
          <li className="px-3 py-8 text-center text-sm text-muted">Nenhuma conversa aqui.</li>
        ) : null}
        {visible.map((item) => (
          <li key={item.id}>
            <Link
              href={{ pathname: "/atendente", query: { conversa: item.id } }}
              aria-current={item.id === selectedId ? "true" : undefined}
              className={cn(
                "flex gap-3 rounded-xl px-3 py-3 hover:bg-surface",
                item.id === selectedId && "bg-surface",
              )}
            >
              <PersonAvatar name={item.employeeName} isOnline={item.status !== "closed"} />
              <span className="min-w-0 flex-1 border-b border-line pb-3">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-[15px] font-semibold text-ink">
                    {item.employeeName}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-[12px]",
                      item.waitingMessages > 0 ? "font-semibold text-primary" : "text-muted",
                    )}
                  >
                    {formatDay(item.updatedAt) === today
                      ? formatClock(item.updatedAt)
                      : formatDay(item.updatedAt)}
                  </span>
                </span>
                <span className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="truncate text-sm text-subtle">{item.preview}</span>
                  {item.waitingMessages > 0 ? (
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">
                      {item.waitingMessages}
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block">
                  <StatusLine tone={item.statusLine.tone} text={item.statusLine.text} />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
