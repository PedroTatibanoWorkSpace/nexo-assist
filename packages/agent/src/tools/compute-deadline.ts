import { createTool } from "@mastra/core/tools";
import { assessDeadline, ticketRefSchema } from "@nexo/core";
import { z } from "zod";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

export function computeDeadlineTool(context: ToolContext) {
  return createTool({
    id: "computeDeadline",
    description:
      "Calcula, por regra do service desk, o prazo de resposta de um chamado do funcionário e diz se ele está vencido.",
    inputSchema: z.object({ ref: ticketRefSchema }),
    execute: async ({ ref }) => {
      const ticket = await runToolStep(
        context,
        "computeDeadline",
        "calculou o prazo",
        async (client) => {
          const seen = context.seenTickets.get(ref);
          return seen ?? (await client.getTicket(viewerOf(context), ref)).ticket;
        },
      );
      if (isToolFailure(ticket)) {
        return ticket;
      }
      const deadline = assessDeadline(ticket, context.now());
      if (deadline.clock !== "running") {
        return {
          ref,
          clock: deadline.clock,
          explanation:
            deadline.clock === "paused"
              ? "O prazo está pausado: o pedido foi aprovado e aguarda entrega."
              : "O chamado está resolvido.",
        };
      }
      context.recorder.recordRule({
        rule: "R8",
        detail: `${ref}: prazo de ${deadline.responseTime}, ${deadline.isOverdue ? "vencido" : "dentro do prazo"}.`,
      });
      if (deadline.isOverdue) {
        context.recorder.evidence.overdueTicketRefs.push(ref);
      }
      return {
        ref,
        clock: "running",
        responseTime: deadline.responseTime,
        dueAt: deadline.dueAt.toISOString(),
        isOverdue: deadline.isOverdue,
        lastUpdateAt: ticket.updatedAt.toISOString(),
      };
    },
  });
}
