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
      "Lista os chamados do funcionário que podem ser o mesmo problema: todos os abertos e os resolvidos que ainda podem ser reabertos, marcando os da categoria informada. Compare pelo assunto, não só pela categoria. Use antes de propor um chamado novo.",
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
      const candidates = findDuplicateCandidates(tickets, null, context.now());
      const refs = (list: typeof tickets) => list.map((ticket) => ticket.ref).join(", ");
      context.recorder.recordRule({
        rule: "R3",
        detail:
          candidates.open.length === 0
            ? "Nenhum chamado aberto para comparar."
            : `Abertos para comparar: ${refs(candidates.open)}.`,
      });
      if (candidates.reopenable.length > 0) {
        context.recorder.recordRule({
          rule: "R4",
          detail: `Resolvidos há pouco que podem ser reabertos: ${refs(candidates.reopenable)}.`,
        });
      }
      const describe = (ticket: (typeof tickets)[number]) => ({
        ...describeTicketForModel(ticket),
        description: ticket.description,
        isSameCategory: ticket.category === category,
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
