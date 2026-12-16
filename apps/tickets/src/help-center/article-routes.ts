import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { problem, problemSchema } from "../http/problem";
import type { ServiceEnv } from "../http/service-auth";
import type { ArticleRepository } from "./article-repository";

const articleSchema = z
  .object({ slug: z.string(), title: z.string(), body: z.string() })
  .openapi("HelpArticle");

const searchArticles = createRoute({
  method: "get",
  path: "/help-center/articles",
  tags: ["Central de ajuda"],
  summary: "Busca artigos por texto livre, ordenados por relevância (bm25).",
  request: {
    query: z.object({
      query: z.string().trim().min(1).max(300),
      limit: z.coerce.number().int().min(1).max(10).default(3),
    }),
  },
  responses: {
    200: {
      content: {
        "application/json": {
          schema: z.object({ articles: z.array(articleSchema.extend({ score: z.number() })) }),
        },
      },
      description: "Artigos encontrados",
    },
  },
});

const getArticle = createRoute({
  method: "get",
  path: "/help-center/articles/{slug}",
  tags: ["Central de ajuda"],
  summary: "Lê um artigo.",
  request: { params: z.object({ slug: z.string() }) },
  responses: {
    200: { content: { "application/json": { schema: articleSchema } }, description: "Artigo" },
    404: {
      content: { "application/json": { schema: problemSchema } },
      description: "Artigo inexistente",
    },
  },
});

export function articleRoutes(repository: ArticleRepository) {
  return new OpenAPIHono<ServiceEnv>()
    .openapi(searchArticles, (context) => {
      const { query, limit } = context.req.valid("query");
      return context.json({ articles: repository.search(query, limit) }, 200);
    })
    .openapi(getArticle, (context) => {
      const article = repository.find(context.req.valid("param").slug);
      if (!article) {
        return problem(context, 404, "article_not_found", "Artigo não encontrado.");
      }
      return context.json(article, 200);
    });
}
