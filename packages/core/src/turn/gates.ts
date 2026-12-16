import type { ConversationStatus } from "../conversation/conversation-status";
import type { RuleId } from "../decision/rules";
import { policy } from "../policy.config";

export type GateDecision =
  | { outcome: "proceed"; messagesUsed: number }
  | { outcome: "hold" }
  | { outcome: "refuse"; message: string }
  | { outcome: "hand_off"; rule: RuleId; message: string };

export function evaluateGates(input: {
  status: Exclude<ConversationStatus, "closed">;
  messagesSent: number;
  text: string;
}): GateDecision {
  if (input.status !== "agent") {
    return { outcome: "hold" };
  }
  if (input.text.trim().length === 0) {
    return { outcome: "refuse", message: "Escreva o que está acontecendo." };
  }
  if (input.text.length > policy.maxMessageLength) {
    return {
      outcome: "refuse",
      message: `A mensagem passou de ${policy.maxMessageLength} caracteres. Pode resumir?`,
    };
  }
  if (input.messagesSent >= policy.messageLimitPerSession) {
    return {
      outcome: "hand_off",
      rule: "R9",
      message: `Esta conversa chegou ao limite de ${policy.messageLimitPerSession} mensagens. Um analista continua daqui.`,
    };
  }
  return { outcome: "proceed", messagesUsed: input.messagesSent + 1 };
}
