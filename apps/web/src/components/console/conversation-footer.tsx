"use client";

import { Bot, CircleCheck, Hand, Headset, SendHorizontal } from "lucide-react";
import { useState, useTransition } from "react";
import { actOnConversation, replyAsAnalyst } from "@/app/atendente/actions";
import type { ConsoleAction } from "@/server/console/console-actions";
import type { ConsoleDetail } from "@/server/console/console-views";
import { formatClock } from "../chat/format-time";
import { Button } from "../ui/button";

export function ConversationActions({ detail }: { detail: ConsoleDetail }) {
  const { run, isPending, error } = useConsoleAction(detail.id);
  if (detail.status !== "with_analyst" || !detail.isMine) {
    return null;
  }
  return (
    <div className="flex items-center gap-2">
      {error ? (
        <span role="alert" className="text-[13px] text-danger">
          {error}
        </span>
      ) : null}
      <Button variant="outline" disabled={isPending} onClick={() => run("return")}>
        <Bot />
        Devolver ao agent
      </Button>
      <Button variant="danger" disabled={isPending} onClick={() => run("close")}>
        <CircleCheck />
        Encerrar atendimento
      </Button>
    </div>
  );
}

export function ConversationFooter({ detail }: { detail: ConsoleDetail }) {
  const { run, isPending, error, reply } = useConsoleAction(detail.id);
  const [text, setText] = useState("");
  const firstName = detail.employee.name.split(" ")[0];

  if (detail.status === "with_analyst" && detail.isMine) {
    return (
      <form
        className="flex items-end gap-2 border-t border-line bg-white px-5 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          const message = text.trim();
          if (message) {
            reply(message, () => setText(""));
          }
        }}
      >
        <label htmlFor="analyst-message" className="sr-only">
          Mensagem para {firstName}
        </label>
        <textarea
          id="analyst-message"
          rows={1}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={`Escreva para ${firstName}...`}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl bg-surface px-4 py-3 text-[15px] text-ink outline-none [field-sizing:content] focus:ring-2 focus:ring-primary-line"
        />
        <button
          type="submit"
          aria-label="Enviar"
          disabled={isPending || text.trim() === ""}
          className="grid size-11 place-items-center rounded-full bg-primary text-white disabled:opacity-50"
        >
          <SendHorizontal className="size-5" />
        </button>
        {error ? (
          <p role="alert" className="text-[13px] text-danger">
            {error}
          </p>
        ) : null}
      </form>
    );
  }

  return (
    <div className="border-t border-line bg-white px-5 py-3">
      {detail.status === "waiting_analyst" ? (
        <div className="mb-3 flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-full bg-warning-soft text-warning-text">
            <Hand className="size-4" aria-hidden="true" />
          </span>
          <p className="flex-1 text-sm">
            <span className="block font-semibold text-ink">{firstName} espera um atendente</span>
            <span className="text-[13px] text-subtle">
              Agent pausado
              {detail.handoff.dueAt ? ` · até ${formatClock(detail.handoff.dueAt)}` : ""}
            </span>
          </p>
          <Button variant="outline" disabled={isPending} onClick={() => run("return")}>
            <Bot />
            Devolver ao agent
          </Button>
          <Button disabled={isPending} onClick={() => run("assume")}>
            <Headset />
            Assumir atendimento
          </Button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mb-2 text-[13px] text-danger">
          {error}
        </p>
      ) : null}
      <p className="rounded-xl bg-surface px-4 py-3 text-[15px] text-muted">{footerHint(detail)}</p>
    </div>
  );
}

function footerHint(detail: ConsoleDetail): string {
  switch (detail.status) {
    case "waiting_analyst":
      return "Assuma o atendimento para responder";
    case "with_analyst":
      return `${detail.assigneeName ?? "Outro analista"} está atendendo`;
    case "agent":
      return "O agent está atendendo. Você acompanha por aqui.";
    case "closed":
      return "Atendimento encerrado.";
  }
}

function useConsoleAction(conversationId: string) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return {
    isPending,
    error,
    run: (action: ConsoleAction) =>
      startTransition(async () => setError(await actOnConversation(conversationId, action))),
    reply: (text: string, onSent: () => void) =>
      startTransition(async () => {
        const failure = await replyAsAnalyst(conversationId, text);
        setError(failure);
        if (failure === null) {
          onSent();
        }
      }),
  };
}
