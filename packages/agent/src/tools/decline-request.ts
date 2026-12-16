import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ToolContext } from "./tool-context";

export function declineRequestTool(context: ToolContext) {
  return createTool({
    id: "declineRequest",
    description:
      "Registra que você recusou um pedido que o assistente não pode atender, como ver chamados de outra pessoa ou listar chamados da empresa. Depois diga ao funcionário, em uma frase, o que ele pode fazer.",
    inputSchema: z.object({
      reason: z.enum(["privacy", "not_supported"]),
      explanation: z.string().describe("Por que o pedido foi recusado, em uma frase."),
    }),
    execute: async ({ reason, explanation }) => {
      context.recorder.noteToolCall("declineRequest");
      context.recorder.evidence.isDeclined = true;
      context.recorder.recordStep({
        tool: "declineRequest",
        label: "recusou o pedido",
        durationMs: 0,
        attempts: 0,
        outcome: "blocked",
        detail: explanation,
      });
      if (reason === "privacy") {
        context.recorder.recordRule({ rule: "R6", detail: `Pedido recusado: ${explanation}` });
      }
      return { status: "declined" };
    },
  });
}
