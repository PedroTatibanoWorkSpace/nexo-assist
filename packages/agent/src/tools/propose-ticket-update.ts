import { createTool } from "@mastra/core/tools";
import { canReopen, isTicketOpen, ticketRefSchema } from "@nexo/core";
import { differenceInCalendarDays } from "date-fns";
import { z } from "zod";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

export function proposeTicketUpdateTool(context: ToolContext) {
  return createTool({
    id: "proposeTicketUpdate",
    description:
      "Monta o rascunho de um complemento para um chamado aberto do funcionário, ou da reabertura de um chamado resolvido há pouco. Não altera nada: só o botão Confirmar altera.",
    inputSchema: z.object({
      ref: ticketRefSchema,
      note: z.string().describe("O que vai ser acrescentado ao chamado, escrito para o analista."),
    }),
    execute: async ({ ref, note }) => {
      const outcome = await runToolStep(
        context,
        "proposeTicketUpdate",
        "montou a atualização",
        async (client) => {
          const { ticket } = await client.getTicket(viewerOf(context), ref);
          const now = context.now();
          if (isTicketOpen(ticket)) {
            const draftId = await context.drafts.save({
              kind: "update",
              ticketRef: ref,
              ticketTitle: ticket.title,
              note,
            });
            return { status: "proposed" as const, kind: "update" as const, draftId, ticket };
          }
          if (!canReopen(ticket, now)) {
            return { status: "cannot_reopen" as const, ticket };
          }
          const draftId = await context.drafts.save({
            kind: "reopen",
            ticketRef: ref,
            ticketTitle: ticket.title,
            note,
          });
          return { status: "proposed" as const, kind: "reopen" as const, draftId, ticket };
        },
        (result) => (result.status === "cannot_reopen" ? "Fora da janela de reabertura." : null),
      );
      if (isToolFailure(outcome)) {
        return outcome;
      }
      const resolvedDaysAgo = outcome.ticket.resolvedAt
        ? differenceInCalendarDays(context.now(), outcome.ticket.resolvedAt)
        : null;
      if (outcome.status === "cannot_reopen") {
        context.recorder.recordRule({
          rule: "R4",
          detail: `${ref} foi resolvido há ${resolvedDaysAgo} dias: fora da janela de reabertura.`,
        });
        return {
          status: "cannot_reopen",
          instruction:
            "Esse chamado não pode mais ser reaberto. Proponha um chamado novo citando o número dele.",
        };
      }
      context.recorder.recordRule(
        outcome.kind === "reopen"
          ? {
              rule: "R4",
              detail: `${ref} foi resolvido há ${resolvedDaysAgo} dias: pode ser reaberto.`,
            }
          : { rule: "R3", detail: `Complementa o ${ref} em vez de abrir outro chamado.` },
      );
      context.recorder.recordRule({
        rule: "R2",
        detail: `Rascunho ${outcome.draftId} aguardando confirmação do funcionário.`,
      });
      context.recorder.addPart({
        type: "draft",
        draftId: outcome.draftId,
        draft: { kind: outcome.kind, ticketRef: ref, ticketTitle: outcome.ticket.title, note },
      });
      return {
        status: "proposed",
        kind: outcome.kind,
        draftId: outcome.draftId,
        instruction: "O card já aparece para o funcionário. Peça para ele conferir e confirmar.",
      };
    },
  });
}
