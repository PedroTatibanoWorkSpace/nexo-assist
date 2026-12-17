import { createTool } from "@mastra/core/tools";
import { ticketRefSchema } from "@nexo/core";
import { z } from "zod";
import { summarizeTicket } from "./ticket-views";
import type { ToolContext } from "./tool-context";

const shownBelow = "A pergunta e as opções aparecem abaixo da sua mensagem. Não escreva mais nada.";

export function askOptionsTool(context: ToolContext) {
  return createTool({
    id: "askOptions",
    description:
      "Mostra uma pergunta com respostas rápidas em botões, ou uma lista de chamados do funcionário para ele escolher. Use options para respostas curtas, ou ticketRefs com chamados que você já consultou nesta resposta.",
    inputSchema: z.object({
      question: z.string().describe("A pergunta, curta, como 'Quem está sendo afetado?'."),
      options: z
        .array(z.string())
        .describe("De 2 a 5 respostas curtas. Vazio quando usar ticketRefs."),
      ticketRefs: z
        .array(ticketRefSchema)
        .describe("Chamados para escolher. Vazio quando usar options."),
    }),
    execute: async ({ question, options, ticketRefs }) => {
      context.recorder.noteToolCall("askOptions");
      if (ticketRefs.length > 0) {
        const tickets = ticketRefs.flatMap((ref) => {
          const ticket = context.seenTickets.get(ref);
          return ticket ? [summarizeTicket(ticket)] : [];
        });
        context.recorder.addPart({ type: "ticket_choice", question, tickets });
        return { shown: tickets.map((ticket) => ticket.ref), instruction: shownBelow };
      }
      context.recorder.addPart({ type: "options", question, options: options.slice(0, 5) });
      return { shown: options.slice(0, 5), instruction: shownBelow };
    },
  });
}
