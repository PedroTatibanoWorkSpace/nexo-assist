import { createTool } from "@mastra/core/tools";
import { assessDeadline, ticketRefSchema } from "@nexo/core";
import { z } from "zod";
import { describeTicketForModel, ticketCard } from "./ticket-views";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

export function getMyTicketTool(context: ToolContext) {
  return createTool({
    id: "getMyTicket",
    description:
      "Consulta um chamado do funcionário pelo número (INC-xxxxx ou REQ-xxxxx) e mostra o card dele na conversa. Devolve não encontrado se o chamado não for dele.",
    inputSchema: z.object({ ref: ticketRefSchema.describe("Número do chamado, como INC-20311.") }),
    execute: async ({ ref }) => {
      const detail = await runToolStep(context, "getMyTicket", `consultou o ${ref}`, (client) =>
        client.getTicket(viewerOf(context), ref),
      );
      if (isToolFailure(detail)) {
        return detail;
      }
      const { ticket, events } = detail;
      context.seenTickets.set(ticket.ref, ticket);
      context.recorder.addPart(ticketCard(ticket, assessDeadline(ticket, context.now())));
      return {
        ticket: { ...describeTicketForModel(ticket), description: ticket.description },
        recentEvents: events.slice(-3).map(({ kind, author, body, createdAt }) => ({
          kind,
          author,
          body,
          at: createdAt.toISOString(),
        })),
      };
    },
  });
}
