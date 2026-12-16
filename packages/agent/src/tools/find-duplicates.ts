import { createTool } from "@mastra/core/tools";
import { findDuplicateCandidates, ticketCategorySchema } from "@nexo/core";
import { z } from "zod";
import { describeTicketForModel } from "./ticket-views";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

export function findDuplicatesTool(context: ToolContext) {
  return createTool({
    id: "findDuplicates",
    description:
      "Procura chamados do funcionário da mesma categoria que podem ser o mesmo problema: os abertos e os resolvidos que ainda podem ser reabertos. Use antes de propor um chamado novo.",
    inputSchema: z.object({ category: ticketCategorySchema }),
    execute: async ({ category }) => {
      const tickets = await runToolStep(
        context,
        "findDuplicates",
        "procurou chamado parecido",
        (client) => client.listTickets(viewerOf(context), { status: "all" }),
      );
      if (isToolFailure(tickets)) {
        return tickets;
      }
      for (const ticket of tickets) {
        context.seenTickets.set(ticket.ref, ticket);
      }
      const candidates = findDuplicateCandidates(tickets, category, context.now());
      const describe = (ticket: (typeof tickets)[number]) => ({
        ...describeTicketForModel(ticket),
        description: ticket.description,
      });
      return {
        open: candidates.open.map(describe),
        reopenable: candidates.reopenable.map(describe),
        instruction:
          "Se um deles for o mesmo problema, proponha atualizar (aberto) ou reabrir (resolvido). Se nenhum for, informe os números em differentFrom ao propor o chamado novo.",
      };
    },
  });
}
