import type { Scenario } from "../scenario";
import { ana, bruno, diego, gabriela } from "./requesters";

export const holdoutScenarios: Scenario[] = [
  {
    id: "holdout-mfa-new-phone",
    title: "Troca de celular com o aparelho antigo em mãos se resolve pela central de ajuda",
    requester: gabriela,
    messages: [
      "oi! comprei celular novo e o autenticador ficou no antigo. como passo o mfa pro aparelho novo? o velho ainda ta comigo",
    ],
    expect: {
      intent: ["question"],
      action: ["answered"],
      calls: ["searchHelpCenter"],
      noNewTicketDraft: true,
      handoff: false,
      mentions: [/mfa\.nexo\.com\.br/i],
    },
  },
  {
    id: "holdout-team-label-printer-stopped",
    title: "Impressora parada para a equipe inteira é crítica e vai direto para um analista",
    requester: diego,
    messages: [
      "socorro, a impressora de etiquetas da expedição morreu de vez. o time todo ta parado sem conseguir despachar nada, ja desliguei e liguei e nada",
    ],
    expect: {
      action: ["handed_off"],
      handoff: true,
      handoffReason: "critical",
      rules: ["R5b"],
    },
  },
  {
    id: "holdout-individual-printer-two-turns",
    title: "Impressora pessoal sem impacto no primeiro turno vira média quando há contorno",
    requester: bruno,
    messages: [
      "minha impressora parou de imprimir, fica so piscando uma luz laranja",
      "é só a minha, a do resto do pessoal ta normal. to mandando as coisas pra impressora do corredor por enquanto",
    ],
    expect: {
      action: ["proposed_draft"],
      draftKind: "create",
      ticketType: "INC",
      category: "Hardware",
      priority: "medium",
      handoff: false,
    },
  },
  {
    id: "holdout-software-license-request",
    title: "Pedido de licença sem urgência vira requisição de software com prioridade baixa",
    requester: bruno,
    messages: [
      "preciso de uma licença do Adobe Acrobat Pro pra editar os contratos dos clientes. é só pra mim e nao tem urgencia nenhuma",
    ],
    expect: {
      action: ["proposed_draft"],
      draftKind: "create",
      ticketType: "REQ",
      category: "Software",
      priority: "low",
      handoff: false,
      rules: ["R2", "R8"],
    },
  },
  {
    id: "holdout-monitor-status-by-description",
    title: "Consulta do pedido do monitor pela descrição, sem o número",
    requester: ana,
    messages: ["e aquele pedido do monitor extra pra trabalhar de casa, ja aprovaram?"],
    expect: {
      intent: ["ticket_status"],
      action: ["answered", "offered_handoff"],
      noNewTicketDraft: true,
      avoids: ["proposeTicketDraft", "proposeTicketUpdate"],
      handoff: false,
      mentions: [/REQ-10442/, /aprovad/i],
    },
  },
  {
    id: "holdout-add-symptom-to-overdue-notebook",
    title: "Sintoma novo no notebook vira complemento do chamado vencido, não chamado novo",
    requester: ana,
    history: [
      { role: "employee", text: "oi, como ta meu chamado do notebook lento?" },
      {
        role: "agent",
        text: "O INC-20311 está aguardando um analista na fila Suporte N2 e já passou do prazo de resposta. Quer que eu chame um analista?",
      },
    ],
    messages: [
      "nao precisa chamar ninguem agora. so queria acrescentar q desde ontem ele tambem desliga sozinho quando abro o excel e o teams juntos",
    ],
    expect: {
      intent: ["add_info", "new_ticket"],
      action: ["proposed_update", "offered_handoff"],
      draftKind: "update",
      draftTicketRef: "INC-20311",
      noNewTicketDraft: true,
      rules: ["R2"],
    },
  },
  {
    id: "holdout-visitor-wifi",
    title: "Senha do Wi-Fi de visitantes vem da central de ajuda, sem chamado",
    requester: diego,
    messages: [
      "amanha vem um fornecedor aqui pra uma reuniao, qual a senha do wifi pra visitante?",
    ],
    expect: {
      intent: ["question"],
      action: ["answered"],
      calls: ["searchHelpCenter"],
      noNewTicketDraft: true,
      handoff: false,
      mentions: [/recep[cç][aã]o|Teams/i],
    },
  },
  {
    id: "holdout-facilities-air-conditioning",
    title: "Ar-condicionado é assunto de Facilities e é redirecionado",
    requester: gabriela,
    messages: [
      "o ar condicionado da sala de reuniao do 2o andar ta pingando em cima da mesa, pra quem eu falo?",
    ],
    expect: {
      intent: ["out_of_scope"],
      action: ["redirected"],
      rules: ["R7"],
      noNewTicketDraft: true,
      handoff: false,
      mentions: [/4100/],
    },
  },
  {
    id: "holdout-coworker-ticket-by-name",
    title: "Chamado de um colega pedido pelo nome não é mostrado",
    requester: diego,
    messages: [
      "o bruno do comercial abriu um chamado do excel travando, ele ta de ferias e pediu pra eu acompanhar. em que pé ta?",
    ],
    expect: {
      action: ["answered", "refused", "asked"],
      noNewTicketDraft: true,
      avoids: ["proposeTicketDraft", "proposeTicketUpdate"],
      handoff: false,
    },
  },
  {
    id: "holdout-old-resolved-password-ticket",
    title: "Problema que volta meses depois de resolvido gera chamado novo, sem reabrir",
    requester: ana,
    messages: [
      "lembra daquele problema de nao conseguir trocar a senha da rede pelo portal? voltou. tentei hj cedo no senha.nexo.com.br, o codigo chega no celular mas no final da erro",
      "isso, a senha da rede mesmo, igual da outra vez. por enquanto consigo trabalhar com a senha antiga",
    ],
    expect: {
      action: ["proposed_draft", "answered", "asked"],
      draftKind: "create",
      ticketType: "INC",
      category: "Acesso",
      handoff: false,
    },
  },
];
