import { policy } from "../policy.config";

export const ruleIds = [
  "R1",
  "R2",
  "R3",
  "R4",
  "R5a",
  "R5b",
  "R5c",
  "R5d",
  "R6",
  "R7",
  "R8",
  "R9",
] as const;
export type RuleId = (typeof ruleIds)[number];

export const rules: Record<RuleId, string> = {
  R1: "Campos obrigatórios",
  R2: "Confirmação antes de criar ou atualizar",
  R3: "Sem duplicata",
  R4: `Reabrir resolvido há até ${policy.reopenWindowDays} dias`,
  R5a: "Transferir quando o funcionário pede",
  R5b: "Transferir caso crítico",
  R5c: "Oferecer analista em chamado vencido",
  R5d: "Transferir com baixa confiança",
  R6: "Privacidade",
  R7: "Escopo só TI",
  R8: "Prioridade e prazo",
  R9: `Limite de ${policy.messageLimitPerSession} mensagens por sessão`,
};

export type RuleFiring = {
  rule: RuleId;
  detail: string;
};
