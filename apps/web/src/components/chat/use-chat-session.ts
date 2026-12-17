"use client";

import type { MessagePart } from "@nexo/agent/message-parts";
import type { ToolStep } from "@nexo/core";
import { useCallback, useState } from "react";
import {
  type ConversationState,
  type DraftStatus,
  draftDecisionSchema,
  employeeChatSchema,
  type TimelineEntry,
} from "@/conversation/chat-contract";
import type { DraftEdit } from "./parts/draft-card";
import { readChatStream } from "./read-chat-stream";

export type PendingTurn = {
  employeeText: string;
  steps: ToolStep[];
  parts: MessagePart[];
  text: string;
};

export type ChatSessionState = {
  conversation: ConversationState | null;
  timeline: TimelineEntry[];
  drafts: Record<string, DraftStatus>;
};

export function useChatSession(initial: ChatSessionState) {
  const [conversation, setConversation] = useState(initial.conversation);
  const [timeline, setTimeline] = useState(initial.timeline);
  const [drafts, setDrafts] = useState(initial.drafts);
  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const send = useCallback(async (text: string) => {
    setNotice(null);
    setPending({ employeeText: text, steps: [], parts: [], text: "" });
    try {
      const response = await fetch("/api/chat/messages", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      if (!response.ok) {
        setNotice(
          response.status === 401
            ? "Sua sessão expirou. Entre de novo."
            : "Não consegui enviar. Tente de novo.",
        );
        return;
      }
      for await (const event of readChatStream(response)) {
        switch (event.type) {
          case "accepted":
            setTimeline((entries) => [...entries, { kind: "message", message: event.message }]);
            setPending((turn) => turn && { ...turn, employeeText: "" });
            break;
          case "step":
            setPending((turn) => turn && { ...turn, steps: [...turn.steps, event.step] });
            break;
          case "part":
            setPending((turn) => turn && { ...turn, parts: [...turn.parts, event.part] });
            break;
          case "text":
            setPending((turn) => turn && { ...turn, text: turn.text + event.delta });
            break;
          case "done": {
            const { message } = event;
            if (message) {
              setTimeline((entries) => [...entries, { kind: "message", message }]);
              registerDrafts(message.parts, setDrafts);
            }
            setPending(null);
            setConversation(event.conversation);
            break;
          }
          case "rejected":
            setNotice(event.reason);
            break;
        }
      }
    } catch {
      setNotice(
        "A conexão caiu no meio da resposta. Recarregue a página para ver o que foi salvo.",
      );
    } finally {
      setPending(null);
    }
  }, []);

  const decideDraft = useCallback(async (draftId: string, decision: "confirm" | "cancel") => {
    const response = await fetch(`/api/drafts/${draftId}/${decision}`, { method: "POST" });
    const outcome = draftDecisionSchema.parse(await response.json());
    if (outcome.status === "confirmed" || outcome.status === "cancelled") {
      const { event } = outcome;
      setDrafts((current) => ({
        ...current,
        [draftId]: {
          label: draftId,
          status: outcome.status,
          ticketRef: outcome.status === "confirmed" ? outcome.ticketRef : null,
        },
      }));
      if (event) {
        setTimeline((entries) => [...entries, { kind: "event", event }]);
      }
      return null;
    }
    return outcome.status === "not_found" ? "Rascunho não encontrado." : outcome.message;
  }, []);

  const editDraft = useCallback(async (draftId: string, edit: DraftEdit) => {
    const response = await fetch(`/api/drafts/${draftId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(edit),
    });
    return response.ok ? null : "Não consegui salvar a edição. Confira os campos.";
  }, []);

  const refresh = useCallback(async () => {
    const response = await fetch("/api/chat/state", { cache: "no-store" });
    if (!response.ok) {
      return;
    }
    const state = employeeChatSchema.parse(await response.json());
    setConversation(state.conversation);
    setTimeline(state.timeline);
    setDrafts(state.drafts);
  }, []);

  return { conversation, timeline, drafts, pending, notice, send, decideDraft, editDraft, refresh };
}

function registerDrafts(
  parts: MessagePart[],
  setDrafts: (
    update: (current: Record<string, DraftStatus>) => Record<string, DraftStatus>,
  ) => void,
) {
  const labels = parts.flatMap((part) => (part.type === "draft" ? [part.draftId] : []));
  if (labels.length > 0) {
    setDrafts((current) => ({
      ...current,
      ...Object.fromEntries(
        labels.map((label) => [label, { label, status: "pending" as const, ticketRef: null }]),
      ),
    }));
  }
}
