import { TZDate } from "@date-fns/tz";
import { policy } from "@nexo/core";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import type { Requester } from "../tools/tool-context";

export function renderTurnContext(requester: Requester, summary: string, now: Date): string {
  const localNow = new TZDate(now.getTime(), policy.timeZone);
  const lines = [
    `Agora: ${format(localNow, "EEEE, dd/MM/yyyy HH:mm", { locale: ptBR })} (horário de Brasília).`,
    `Funcionário: ${requester.name}, ${requester.department}${requester.operatingSystem ? `, notebook com ${requester.operatingSystem}` : ""}.`,
    `Resumo do caso até aqui: ${summary || "conversa nova."}`,
  ];
  return `<contexto>\n${lines.join("\n")}\n</contexto>`;
}

export function wrapMessage(message: string): string {
  return `<mensagem>\n${message}\n</mensagem>`;
}

export function wrapEvent(detail: string): string {
  return `<evento>${detail}</evento>`;
}

export function unwrapMessage(text: string): string {
  return /<mensagem>\n([\s\S]*)\n<\/mensagem>/.exec(text)?.[1] ?? text;
}
