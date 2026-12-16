const stopwords = new Set(
  "a o as os de da do das dos e em na no nas nos um uma uns umas que com para por pra pro meu minha meus minhas seu sua se ao aos eu ele ela isso esse essa este esta como mas nao sim ja tem ter esta estou foi ser sobre the is to of and my".split(
    " ",
  ),
);

export function buildMatchExpression(query: string): string | null {
  const terms =
    query
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? [];
  const meaningful = [...new Set(terms)].filter((term) => term.length > 1 && !stopwords.has(term));
  if (meaningful.length === 0) {
    return null;
  }
  return meaningful.map((term) => `"${term}"*`).join(" OR ");
}
