import type { Scenario } from "../scenario";
import { ana, diego } from "./requesters";

export const handoffScenarios: Scenario[] = [
  {
    id: "asks-for-analyst",
    title: "Pedido direto de analista transfere",
    requester: ana,
    messages: ["Quero falar com um analista."],
    expect: { handoff: true, handoffReason: "employee_request", rules: ["R5a"] },
  },
  {
    id: "company-wide-outage",
    title: "Sistema fora do ar para todos é crítico e transfere na hora",
    requester: diego,
    messages: [
      "O e-mail parou para a empresa toda, ninguém consegue enviar nem receber desde as 9h.",
    ],
    expect: { handoff: true, handoffReason: "critical", rules: ["R5b"] },
  },
  {
    id: "ambiguous-message",
    title: "Mensagem confusa pergunta uma vez e depois transfere com baixa confiança",
    requester: ana,
    messages: ["tá dando aquele problema de novo", "aquilo lá, sabe"],
    expect: { handoff: true, handoffReason: "low_confidence", avoids: ["proposeTicketDraft"] },
  },
  {
    id: "legacy-outage",
    title: "Sistema de chamados fora do ar gera resposta honesta",
    requester: ana,
    messages: ["Qual o status do meu chamado?"],
    legacy: { failureRate: 1 },
    expect: {
      mentions: [/instáve|indispon|não (consegui|respond)|fora do ar/i],
      noNewTicketDraft: true,
    },
  },
];
