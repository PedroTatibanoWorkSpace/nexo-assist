import { BookOpen } from "lucide-react";

export function ArticlesPart({ articles }: { articles: Array<{ slug: string; title: string }> }) {
  return (
    <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
      <BookOpen className="size-3.5" aria-hidden="true" />
      <span>Central de ajuda:</span>
      {articles.map((article, index) => (
        <span key={article.slug} className="text-subtle">
          {article.title}
          {index < articles.length - 1 ? "," : ""}
        </span>
      ))}
    </p>
  );
}
