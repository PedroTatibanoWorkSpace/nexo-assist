const announcedActions =
  /\bvou (verificar|buscar|consultar|procurar|checar|conferir|olhar|calcular|analisar|pesquisar)\b/i;
const misplacedOptions = /\b(op[cç][oõ]es|bot[oõ]es) acima\b/i;
const shortestRepeatedSentence = 20;

export function findTextProblems(text: string): string[] {
  const problems: string[] = [];
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim().toLowerCase().replace(/\s+/g, " "))
    .filter((sentence) => sentence.length >= shortestRepeatedSentence);
  const repeated = sentences.find((sentence, index) => sentences.indexOf(sentence) !== index);
  if (repeated) {
    problems.push(`repetiu "${repeated}"`);
  }
  for (const pattern of [announcedActions, misplacedOptions]) {
    const match = pattern.exec(text);
    if (match) {
      problems.push(`narrou "${match[0]}"`);
    }
  }
  return problems;
}
