"use client";

import { ArrowUp } from "lucide-react";
import { type FormEvent, type KeyboardEvent, useState } from "react";
import { Button } from "../ui/button";

type ChatComposerProps = {
  isDisabled: boolean;
  placeholder: string;
  messageCount: number;
  messageLimit: number;
  onSend: (text: string) => void;
};

export function ChatComposer({
  isDisabled,
  placeholder,
  messageCount,
  messageLimit,
  onSend,
}: ChatComposerProps) {
  const [text, setText] = useState("");

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    const message = text.trim();
    if (message && !isDisabled) {
      onSend(message);
      setText("");
    }
  };

  const sendOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey) {
      submit(event);
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="flex items-end gap-2 rounded-xl border border-line bg-white p-1.5 pl-4 shadow-xs focus-within:border-primary-line focus-within:ring-4 focus-within:ring-primary-line/40">
        <label htmlFor="chat-message" className="sr-only">
          Mensagem
        </label>
        <textarea
          id="chat-message"
          rows={1}
          value={text}
          maxLength={2000}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={sendOnEnter}
          placeholder={placeholder}
          className="max-h-32 min-h-9 flex-1 resize-none bg-transparent py-1.5 text-[15px] text-ink outline-none [field-sizing:content] placeholder:text-muted"
        />
        <Button type="submit" disabled={isDisabled || text.trim() === ""}>
          <ArrowUp />
          Enviar
        </Button>
      </div>
      <p className="mt-2 text-right text-[13px] text-muted">
        {messageCount}/{messageLimit} mensagens nesta sessão
      </p>
    </form>
  );
}
