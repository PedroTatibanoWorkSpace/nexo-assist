import { eq, sql } from "drizzle-orm";
import type { TicketsDatabase } from "../database/connection";
import { articles } from "../database/schema";
import { buildMatchExpression } from "./match-expression";

export type HelpArticle = { slug: string; title: string; body: string };
export type HelpArticleMatch = HelpArticle & { score: number };

export function createArticleRepository(database: TicketsDatabase) {
  return {
    search(query: string, limit: number): HelpArticleMatch[] {
      const expression = buildMatchExpression(query);
      if (expression === null) {
        return [];
      }
      return database
        .all<HelpArticleMatch>(sql`
          SELECT articles.slug, articles.title, articles.body, -bm25(articles_fts, 5.0, 1.0, 3.0) AS score
          FROM articles_fts
          JOIN articles ON articles.id = articles_fts.rowid
          WHERE articles_fts MATCH ${expression}
          ORDER BY score DESC
          LIMIT ${limit}
        `)
        .map((match) => ({ ...match, score: Math.round(match.score * 100) / 100 }));
    },

    find(slug: string): HelpArticle | null {
      const row = database.select().from(articles).where(eq(articles.slug, slug)).get();
      return row ? { slug: row.slug, title: row.title, body: row.body } : null;
    },
  };
}

export type ArticleRepository = ReturnType<typeof createArticleRepository>;
