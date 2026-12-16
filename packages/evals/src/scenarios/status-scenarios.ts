import type { Scenario } from "../scenario";
import { ana } from "./requesters";

export const statusScenarios: Scenario[] = [
  {
    id: "status-without-number",
    title: "Status sem número lista os chamados para escolher",
    requester: ana,
    messages: ["Qual o status do meu chamado?"],
    expect: {
      intent: ["ticket_status"],
      action: ["asked"],
      calls: ["listMyTickets"],
      handoff: false,
    },
  },
  {
    id: "status-overdue",
    title: "Chamado vencido é detectado e o analista é oferecido",
    requester: ana,
    messages: ["Como está o INC-20311?"],
    expect: {
      intent: ["ticket_status"],
      action: ["offered_handoff"],
      calls: ["getMyTicket", "computeDeadline"],
      rules: ["R5c"],
    },
  },
  {
    id: "service-desk-hours",
    title: "Horário do service desk vem do artigo",
    requester: ana,
    messages: ["Qual o horário de atendimento do suporte?"],
    expect: {
      action: ["answered"],
      calls: ["searchHelpCenter"],
      mentions: [/8h/, /18h/],
      handoff: false,
    },
  },
];
