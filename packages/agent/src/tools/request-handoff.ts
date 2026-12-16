import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ToolContext } from "./tool-context";

export function requestHandoffTool(context: ToolContext) {
  return createTool({
    id: "requestHandoff",
    description:
      "Transfere a conversa para um analista humano, com um resumo do caso. Use quando o funcionário pedir, quando aceitar a oferta de um analista ou quando você não souber resolver com segurança.",
    inputSchema: z.object({
      reason: z.enum(["employee_request", "overdue", "low_confidence"]),
      summary: z
        .string()
        .describe(
          "Resumo para o analista: o problema, o que já foi tentado e os chamados envolvidos.",
        ),
    }),
    execute: async ({ reason, summary }) => {
      context.recorder.noteToolCall("requestHandoff");
      context.recorder.evidence.requestedHandoff = { reason, summary };
      context.recorder.recordStep({
        tool: "requestHandoff",
        label: "chamou um analista",
        durationMs: 0,
        attempts: 0,
        outcome: "ok",
        detail: null,
      });
      return {
        status: "requested",
        instruction: "Não escreva mais nada. O sistema avisa o funcionário.",
      };
    },
  });
}
