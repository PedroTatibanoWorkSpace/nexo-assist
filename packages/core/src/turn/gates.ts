import type { ConversationStatus } from "../conversation/conversation-status";
import type { RuleId } from "../decision/rules";
import { policy } from "../policy.config";

export type GateDecision =
  | { outcome: "proceed"; messagesUsed: number }
  | { outcome: "hold" }
  | { outcome: "refuse"; rule: RuleId | null; message: string; offersAnalyst: boolean };

export function evaluateGates(input: {
  status: Exclude<ConversationStatus, "closed">;
  messagesSent: number;
  text: string;
}): GateDecision {
  if (input.status !== "agent") {
    return { outcome: "hold" };
  }
  if (input.text.trim().length === 0) {
    return {
      outcome: "refuse",
      rule: null,
      message: "Escreva o que está acontecendo.",
      offersAnalyst: false,
    };
  }
  if (input.text.length > policy.maxMessageLength) {
    return {
      outcome: "refuse",
      rule: null,
      message: `A mensagem passou de ${policy.maxMessageLength} caracteres. Pode resumir?`,
      offersAnalyst: false,
    };
  }
  if (input.messagesSent >= policy.messageLimitPerSession) {
    return {
      outcome: "refuse",
      rule: "R9",
      message: `Esta conversa chegou ao limite de ${policy.messageLimitPerSession} mensagens. Se ainda precisar de ajuda, um analista continua daqui.`,
      offersAnalyst: true,
    };
  }
  return { outcome: "proceed", messagesUsed: input.messagesSent + 1 };
}
