import { createTool } from "@mastra/core/tools";
import {
  assessTicketDraft,
  clearNewTicket,
  draftFieldLabels,
  findDuplicateCandidates,
  impactLabels,
  labelCategory,
  priorityLabels,
  ticketCategorySchema,
  ticketRefSchema,
  ticketTypeSchema,
} from "@nexo/core";
import { z } from "zod";
import { describeTicketForModel } from "./ticket-views";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

const typeLabels = { INC: "Incidente", REQ: "Requisição" } as const;

export function proposeTicketDraftTool(context: ToolContext) {
  return createTool({
    id: "proposeTicketDraft",
    description:
      "Monta o rascunho de um chamado novo para o funcionário conferir. Não cria o chamado: só o botão Confirmar cria. A prioridade e o prazo são calculados pelo sistema a partir de quem é afetado e da urgência.",
    inputSchema: z.object({
      title: z
        .string()
        .nullable()
        .describe("Título curto, como 'VPN não conecta no notebook, erro 809'."),
      description: z
        .string()
        .nullable()
        .describe("O que acontece, desde quando e o que já foi tentado, nas palavras do sistema."),
      type: ticketTypeSchema
        .nullable()
        .describe(
          "INC quando algo parou ou não funciona; REQ para pedido de acesso, equipamento ou software.",
        ),
      category: ticketCategorySchema.nullable(),
      affected: z.enum(["individual", "team", "company", "unknown"]).nullable(),
      blocksWork: z.boolean().nullable().describe("O problema impede a pessoa de trabalhar?"),
      hasWorkaround: z
        .boolean()
        .nullable()
        .describe("Existe alternativa para continuar trabalhando?"),
      sameDayCommitment: z
        .string()
        .nullable()
        .describe("Compromisso de hoje que depende disso, como 'reunião com cliente às 14h'."),
      differentFrom: z
        .array(ticketRefSchema)
        .describe("Chamados parecidos que você conferiu e que tratam de outro problema."),
    }),
    execute: async (input) => {
      const assessment = assessTicketDraft(
        {
          title: input.title,
          description: input.description,
          type: input.type,
          category: input.category,
          affected: input.affected,
          urgency: {
            blocksWork: input.blocksWork,
            hasWorkaround: input.hasWorkaround,
            sameDayCommitment: input.sameDayCommitment,
          },
        },
        context.now(),
      );
      if (!assessment.isComplete) {
        const missing = assessment.missingFields.map((field) => draftFieldLabels[field]);
        context.recorder.noteToolCall("proposeTicketDraft");
        context.recorder.recordStep({
          tool: "proposeTicketDraft",
          label: "conferiu os campos obrigatórios",
          durationMs: 0,
          attempts: 0,
          outcome: "blocked",
          detail: `Faltam: ${missing.join(", ")}.`,
        });
        context.recorder.recordRule({ rule: "R1", detail: `Faltam: ${missing.join(", ")}.` });
        return {
          status: "incomplete",
          missing,
          instruction: "Pergunte o que falta antes de propor de novo.",
        };
      }

      const { draft } = assessment;
      const outcome = await runToolStep(
        context,
        "proposeTicketDraft",
        "montou o rascunho",
        async (client) => {
          const tickets = await client.listTickets(viewerOf(context), { status: "all" });
          const candidates = findDuplicateCandidates(tickets, draft.category, context.now());
          const clearance = clearNewTicket(candidates, input.differentFrom);
          if (!clearance.isCleared) {
            return { status: "possible_duplicate" as const, clearance };
          }
          context.recorder.recordStep({
            tool: "proposeTicketDraft",
            label: "classificou a prioridade",
            durationMs: 0,
            attempts: 0,
            outcome: "ok",
            detail: draft.priorityReason,
          });
          context.recorder.recordStep({
            tool: "proposeTicketDraft",
            label: "calculou o prazo",
            durationMs: 0,
            attempts: 0,
            outcome: "ok",
            detail: `Resposta em até ${draft.responseTime}.`,
          });
          return {
            status: "proposed" as const,
            draftId: await context.drafts.save({ kind: "create", ticket: draft }),
          };
        },
        (result) => (result.status === "possible_duplicate" ? result.clearance.reason : null),
      );
      if (isToolFailure(outcome)) {
        return outcome;
      }
      if (outcome.status === "possible_duplicate") {
        context.recorder.recordRule({ rule: "R3", detail: outcome.clearance.reason });
        return {
          status: "possible_duplicate",
          candidates: outcome.clearance.unreviewed.map(describeTicketForModel),
          instruction: outcome.clearance.reason,
        };
      }

      context.recorder.evidence.draftPriority = draft.priority;
      context.recorder.recordRule({
        rule: "R1",
        detail: "Título, descrição, tipo, categoria, prioridade e afetados preenchidos.",
      });
      context.recorder.recordRule({
        rule: "R3",
        detail:
          input.differentFrom.length > 0
            ? `Conferiu ${input.differentFrom.join(", ")}: outro problema.`
            : "Nenhum chamado parecido aberto ou reabrível.",
      });
      context.recorder.recordRule({
        rule: "R8",
        detail: `${draft.priorityReason} Resposta em até ${draft.responseTime}.`,
      });
      context.recorder.recordRule({
        rule: "R2",
        detail: `Rascunho ${outcome.draftId} aguardando confirmação do funcionário.`,
      });
      context.recorder.addPart({
        type: "draft",
        draftId: outcome.draftId,
        draft: {
          kind: "create",
          title: draft.title,
          description: draft.description,
          typeLabel: typeLabels[draft.type],
          categoryLabel: labelCategory(draft.category),
          priority: draft.priority,
          priorityLabel: priorityLabels[draft.priority],
          priorityReason: draft.priorityReason,
          affectedLabel: impactLabels[draft.affected],
          dueAt: draft.dueAt.toISOString(),
          responseTime: draft.responseTime,
          assumptions: draft.assumptions,
        },
      });
      return {
        status: "proposed",
        draftId: outcome.draftId,
        priority: priorityLabels[draft.priority],
        priorityReason: draft.priorityReason,
        responseDueAt: draft.dueAt.toISOString(),
        instruction:
          "O card do rascunho já aparece para o funcionário. Peça para ele conferir e confirmar.",
      };
    },
  });
}
