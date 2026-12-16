import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { describeTicketForModel } from "./ticket-views";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

export function listMyTicketsTool(context: ToolContext) {
  return createTool({
    id: "listMyTickets",
    description:
      "Lista os chamados do funcionário que está conversando. Nunca devolve chamados de outra pessoa.",
    inputSchema: z.object({
      status: z.enum(["open", "resolved", "all"]).describe("Use open para chamados em aberto."),
    }),
    execute: async ({ status }) => {
      const tickets = await runToolStep(
        context,
        "listMyTickets",
        "consultou seus chamados",
        (client) => client.listTickets(viewerOf(context), { status }),
      );
      if (isToolFailure(tickets)) {
        return tickets;
      }
      for (const ticket of tickets) {
        context.seenTickets.set(ticket.ref, ticket);
      }
      return { tickets: tickets.map(describeTicketForModel) };
    },
  });
}
