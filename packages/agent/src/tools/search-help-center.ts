import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import type { ToolContext } from "./tool-context";
import { isToolFailure, runToolStep } from "./tool-step";
import { viewerOf } from "./viewer";

export function searchHelpCenterTool(context: ToolContext) {
  return createTool({
    id: "searchHelpCenter",
    description:
      "Busca artigos da central de ajuda de TI. Use antes de abrir chamado e para qualquer dúvida de como fazer algo. Devolve até 3 artigos.",
    inputSchema: z.object({
      query: z
        .string()
        .describe("Palavras-chave do problema, como 'vpn erro 809' ou 'horário do suporte'."),
    }),
    execute: async ({ query }) => {
      const articles = await runToolStep(
        context,
        "searchHelpCenter",
        "buscou na central de ajuda",
        (tickets) => tickets.searchHelpCenter(viewerOf(context), query),
      );
      if (isToolFailure(articles)) {
        return articles;
      }
      if (articles.length > 0) {
        context.recorder.addPart({
          type: "articles",
          articles: articles.map(({ slug, title }) => ({ slug, title })),
        });
      }
      return { articles: articles.map(({ title, body }) => ({ title, body })) };
    },
  });
}
