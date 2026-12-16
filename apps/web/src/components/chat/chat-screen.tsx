"use client";

import { useEffect, useRef } from "react";
import type { TimelineEntry } from "@/conversation/chat-contract";
import { PageHeader } from "../shell/page-header";
import { AgentMessage, type AgentMessageActions } from "./agent-message";
import { AnalystMessage } from "./analyst-message";
import { ChatComposer } from "./chat-composer";
import { ConversationStatusBadge } from "./conversation-status-badge";
import { EmployeeMessage } from "./employee-message";
import { SystemMarker } from "./system-marker";
import { type ChatSessionState, useChatSession } from "./use-chat-session";

const suggestions = [
  "Minha VPN não conecta",
  "Qual o status do meu chamado?",
  "Preciso de um segundo monitor",
];

export function ChatScreen({ initial, now }: { initial: ChatSessionState; now: string }) {
  const session = useChatSession(initial);
  const { conversation, timeline, pending } = session;
  const endRef = useRef<HTMLDivElement>(null);
  const today = new Date(now);

  const isStreaming = pending !== null;
  const { refresh } = session;
  useEffect(() => {
    if (isStreaming) {
      return;
    }
    const events = new EventSource("/api/chat/events");
    events.onmessage = () => void refresh();
    return () => events.close();
  }, [isStreaming, refresh]);

  const streamedLength = pending
    ? pending.text.length + pending.parts.length + pending.steps.length
    : 0;
  useEffect(() => {
    if (timeline.length > 0 || streamedLength > 0) {
      endRef.current?.scrollIntoView({ block: "end" });
    }
  }, [timeline.length, streamedLength]);

  const latestDraft = [...timeline]
    .reverse()
    .flatMap((entry) => (entry.kind === "message" ? entry.message.parts : []))
    .find((part) => part.type === "draft" && session.drafts[part.draftId]?.status === "pending");
  const actions = (index: number): AgentMessageActions => ({
    isLatest: pending === null && index === lastAgentIndex(timeline),
    chosenAnswer: nextEmployeeText(timeline, index),
    shortcutDraftId: latestDraft?.type === "draft" ? latestDraft.draftId : null,
    drafts: session.drafts,
    onAnswer: (text) => void session.send(text),
    onDraftDecision: session.decideDraft,
    onDraftEdit: session.editDraft,
  });
  const isWithAnalyst =
    conversation?.status === "waiting_analyst" || conversation?.status === "with_analyst";

  return (
    <>
      <PageHeader
        title="Atendimento"
        aside={<ConversationStatusBadge conversation={conversation} />}
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 overflow-y-auto px-4 md:px-6">
          <div aria-live="polite" className="mx-auto flex max-w-[774px] flex-col gap-5 py-10">
            {timeline.length === 0 && !pending ? (
              <EmptyState onPick={(text) => void session.send(text)} />
            ) : null}
            {timeline.map((entry, index) => (
              <TimelineItem
                key={entryKey(entry)}
                entry={entry}
                actions={actions(index)}
                now={today}
              />
            ))}
            {pending ? (
              <>
                {pending.employeeText ? <EmployeeMessage text={pending.employeeText} /> : null}
                {conversation?.status === "agent" || conversation === null ? (
                  <AgentMessage
                    text={pending.text}
                    parts={pending.parts}
                    steps={pending.steps}
                    trace={null}
                    isStreaming
                    now={today}
                    {...actions(-1)}
                  />
                ) : null}
              </>
            ) : null}
            <div ref={endRef} />
          </div>
        </div>
        <div className="mx-auto w-full max-w-[774px] px-4 pb-4 md:px-6">
          {session.notice ? (
            <p
              role="alert"
              className="mb-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger"
            >
              {session.notice}
            </p>
          ) : null}
          <ChatComposer
            isDisabled={pending !== null}
            placeholder={isWithAnalyst ? "Escreva para o analista..." : "Escreva para o Nexo..."}
            messageCount={conversation?.status === "closed" ? 0 : (conversation?.messageCount ?? 0)}
            messageLimit={conversation?.messageLimit ?? 30}
            onSend={(text) => void session.send(text)}
          />
        </div>
      </main>
    </>
  );
}

function TimelineItem({
  entry,
  actions,
  now,
}: {
  entry: TimelineEntry;
  actions: AgentMessageActions;
  now: Date;
}) {
  if (entry.kind === "event") {
    return <SystemMarker event={entry.event} />;
  }
  const { message } = entry;
  if (message.role === "employee") {
    return <EmployeeMessage text={message.content} />;
  }
  if (message.role === "analyst") {
    return <AnalystMessage message={message} />;
  }
  return (
    <AgentMessage
      text={message.content}
      parts={message.parts}
      steps={message.trace?.steps ?? []}
      trace={message.trace}
      isStreaming={false}
      now={now}
      {...actions}
    />
  );
}

function EmptyState({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="py-16 text-center">
      <h1 className="text-[22px] font-semibold text-ink">Como posso ajudar?</h1>
      <p className="mx-auto mt-2 max-w-[420px] text-[15px] text-subtle">
        Descreva o problema com suas palavras. Eu consulto seus chamados e a central de ajuda, e
        chamo um analista se precisar.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onPick(suggestion)}
            className="h-9 rounded-lg border border-line bg-white px-3 text-sm text-ink shadow-xs hover:border-primary-line hover:bg-primary-soft"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}

function entryKey(entry: TimelineEntry): string {
  return entry.kind === "message" ? entry.message.id : `event-${entry.event.id}`;
}

function lastAgentIndex(timeline: TimelineEntry[]): number {
  return timeline.findLastIndex(
    (entry) => entry.kind === "message" && entry.message.role !== "employee",
  );
}

function nextEmployeeText(timeline: TimelineEntry[], index: number): string | null {
  const next = timeline.slice(index + 1).find((entry) => entry.kind === "message");
  return next?.kind === "message" && next.message.role === "employee" ? next.message.content : null;
}
