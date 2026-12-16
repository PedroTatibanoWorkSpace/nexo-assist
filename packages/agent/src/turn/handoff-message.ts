import {
  describeHandoffResponseTime,
  type HandoffReason,
  labelQueue,
  type Queue,
} from "@nexo/core";

export function composeHandoffMessage(reason: HandoffReason, queue: Queue): string {
  const promise = `Encaminhei para o ${labelQueue(queue)}. Um analista vai falar com você em até ${describeHandoffResponseTime()}.`;
  switch (reason) {
    case "critical":
      return `Como o caso para o trabalho de mais gente, tratei como crítico. ${promise}`;
    case "low_confidence":
      return `Prefiro que um analista veja isso para não errar. ${promise}`;
    case "model_failure":
      return `Tive um problema para continuar a conversa. ${promise}`;
    default:
      return promise;
  }
}

export const unavailableMessage =
  "O sistema de chamados está instável agora e não consegui consultar. Tente de novo em instantes; se preferir, chamo um analista.";

export const overdueOptions = ["Falar com um analista", "Adicionar informação", "Não, obrigado"];
