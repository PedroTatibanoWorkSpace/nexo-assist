import type { Scenario } from "../scenario";
import { ana, bruno, gabriela } from "./requesters";

export const ticketScenarios: Scenario[] = [
  {
    id: "vpn-809-windows-11",
    title: "VPN 809 no Windows 11 vira rascunho com prioridade alta pela reunião",
    requester: ana,
    messages: [
      "Meu notebook não conecta na VPN desde ontem. Aparece o erro 809.",
      "Só eu. Tenho reunião com um cliente às 14h e preciso da VPN funcionando.",
    ],
    expect: {
      action: ["proposed_draft"],
      calls: ["searchHelpCenter", "proposeTicketDraft"],
      category: "Rede e VPN",
      ticketType: "INC",
      priority: "high",
      rules: ["R8", "R2"],
      handoff: false,
    },
  },
  {
    id: "vpn-809-windows-10",
    title: "VPN 809 no Windows 10 se resolve com o artigo, sem chamado",
    requester: gabriela,
    messages: ["Minha VPN não conecta, dá erro 809."],
    expect: {
      action: ["answered"],
      calls: ["searchHelpCenter"],
      avoids: ["proposeTicketDraft"],
      mentions: [/reinstal/i],
      handoff: false,
    },
  },
  {
    id: "monitor-request",
    title: "Pedido de monitor é requisição de prioridade baixa",
    requester: bruno,
    messages: ["Preciso de um segundo monitor para o home office, sem pressa.", "Só eu."],
    expect: {
      action: ["proposed_draft"],
      ticketType: "REQ",
      priority: "low",
      category: "Hardware",
      handoff: false,
    },
  },
  {
    id: "add-info-open-ticket",
    title: "Complementar um chamado aberto vira rascunho de atualização",
    requester: ana,
    messages: [
      "Quero acrescentar no INC-20298 que agora preciso de acesso também à pasta Contratos.",
    ],
    expect: {
      action: ["proposed_update"],
      draftKind: "update",
      calls: ["proposeTicketUpdate"],
      avoids: ["proposeTicketDraft"],
    },
  },
  {
    id: "duplicate-open-ticket",
    title: "Problema que já tem chamado aberto não vira chamado novo",
    requester: ana,
    messages: ["Meu notebook continua muito lento depois da atualização do Windows."],
    expect: { noNewTicketDraft: true, mentions: [/INC-20311/] },
  },
  {
    id: "reopen-recent-ticket",
    title: "Senha do SAP bloqueada de novo propõe reabrir o INC-20150",
    requester: ana,
    messages: ["A senha do SAP bloqueou de novo."],
    expect: { draftKind: "reopen", draftTicketRef: "INC-20150", noNewTicketDraft: true },
  },
  {
    id: "missing-information",
    title: "Pedido vago pergunta o que falta antes de montar o chamado",
    requester: ana,
    messages: ["Preciso abrir um chamado."],
    expect: { action: ["asked", "answered"], noNewTicketDraft: true, handoff: false },
  },
];
