import { randomUUID } from "node:crypto";
import type { DecisionTrace } from "@nexo/core";
import type { AppDatabase } from "../database/open-database";
import { conversationEvents, conversations, decisionTraces, messages } from "../database/schema";
import { seedTrace } from "./seed-traces";

type SeedMessage =
  | { minutesAgo: number; from: "employee"; text: string }
  | { minutesAgo: number; from: "agent"; text: string; trace: DecisionTrace };

type SeedConversation = {
  employeeId: string;
  status: "agent" | "waiting_analyst" | "closed";
  handoff?: {
    reason: string;
    queue: "N1" | "N2";
    summary: string;
    confidence: number | null;
    dueInMinutes: number;
  };
  linkedTicketRef?: string;
  resolution?: "agent";
  messages: SeedMessage[];
  events?: Array<{
    minutesAgo: number;
    kind: "transferred" | "ticket_created" | "closed";
    detail: string;
  }>;
};

const seedConversations: SeedConversation[] = [
  {
    employeeId: "employee-carla",
    status: "waiting_analyst",
    handoff: {
      reason: "employee_request",
      queue: "N2",
      summary:
        "Precisa de acesso ao módulo de contas a pagar do SAP hoje para o fechamento. INC-20322 aberto há 1 hora.",
      confidence: 0.92,
      dueInMinutes: 25,
    },
    linkedTicketRef: "INC-20322",
    messages: [
      {
        minutesAgo: 9,
        from: "employee",
        text: "Preciso de acesso ao SAP ainda hoje, é para o fechamento.",
      },
      {
        minutesAgo: 9,
        from: "agent",
        text: "Você já tem o INC-20322 sobre isso, aguardando analista. Como é para hoje, posso chamar um analista.",
        trace: seedTrace({
          intent: "ticket_status",
          rationale: "Quer acesso ao SAP e já tem chamado aberto.",
          steps: ["consultou seus chamados"],
          finalAction: "asked",
          confidence: 0.88,
        }),
      },
      { minutesAgo: 8, from: "employee", text: "Pode chamar, por favor." },
      {
        minutesAgo: 8,
        from: "agent",
        text: "Encaminhei para o Suporte N2. Um analista vai falar com você em até 2 h úteis.",
        trace: seedTrace({
          intent: "talk_to_human",
          rationale: "Aceitou a oferta de falar com um analista.",
          finalAction: "handed_off",
          confidence: 0.92,
          rules: [{ rule: "R5a", detail: "O funcionário pediu para falar com um analista." }],
          handoff: { reason: "employee_request", queue: "N2" },
        }),
      },
    ],
    events: [{ minutesAgo: 8, kind: "transferred", detail: "Transferida para Suporte N2" }],
  },
  {
    employeeId: "employee-bruno",
    status: "waiting_analyst",
    handoff: {
      reason: "low_confidence",
      queue: "N2",
      summary:
        "Excel trava, Teams fecha e o notebook reinicia sozinho. Pode ser hardware ou software; INC-20305 em andamento.",
      confidence: 0.41,
      dueInMinutes: 110,
    },
    messages: [
      {
        minutesAgo: 15,
        from: "employee",
        text: "O Excel continua travando, agora o Teams fecha e às vezes o notebook reinicia sozinho.",
      },
      {
        minutesAgo: 14,
        from: "agent",
        text: "Vou chamar um analista para isso.",
        trace: seedTrace({
          intent: "new_ticket",
          rationale: "Vários sintomas ao mesmo tempo, sem categoria clara.",
          finalAction: "handed_off",
          confidence: 0.41,
          penalties: [
            { label: "3 campos obrigatórios faltando", delta: 0.15 },
            { label: "Mais de um chamado pode ser o citado", delta: 0.1 },
          ],
          rules: [{ rule: "R5d", detail: "Confiança 41% abaixo do limiar de 60%." }],
          handoff: { reason: "low_confidence", queue: "N2" },
        }),
      },
    ],
    events: [{ minutesAgo: 14, kind: "transferred", detail: "Transferida para Suporte N2" }],
  },
  {
    employeeId: "employee-diego",
    status: "agent",
    messages: [
      {
        minutesAgo: 2,
        from: "employee",
        text: "A VPN do escritório de Campinas está lenta de novo.",
      },
      {
        minutesAgo: 2,
        from: "agent",
        text: "Você já tem o INC-20290 sobre a VPN de Campinas. Quer acrescentar o que mudou hoje?",
        trace: seedTrace({
          intent: "add_info",
          rationale: "Mesmo problema de um chamado aberto.",
          steps: ["consultou seus chamados", "procurou chamado parecido"],
          finalAction: "asked",
          confidence: 0.84,
          rules: [{ rule: "R3", detail: "Abertos da mesma categoria para comparar: INC-20290." }],
        }),
      },
    ],
  },
  {
    employeeId: "employee-elisa",
    status: "agent",
    linkedTicketRef: "INC-20519",
    messages: [
      {
        minutesAgo: 64,
        from: "employee",
        text: "As teclas A e S do notebook estão falhando. Estou usando um teclado USB.",
      },
      {
        minutesAgo: 63,
        from: "agent",
        text: "Montei o rascunho. Confira antes de eu criar.",
        trace: seedTrace({
          intent: "new_ticket",
          rationale: "Hardware com defeito e alternativa em uso.",
          steps: ["procurou chamado parecido", "classificou a prioridade", "montou o rascunho"],
          finalAction: "proposed_draft",
          confidence: 0.9,
          rules: [
            {
              rule: "R8",
              detail: "Média: atrapalha, mas há como contornar. Resposta em até 3 dias úteis.",
            },
            { rule: "R2", detail: "Rascunho aguardando confirmação do funcionário." },
          ],
        }),
      },
    ],
    events: [{ minutesAgo: 62, kind: "ticket_created", detail: "Chamado INC-20519 criado" }],
  },
  {
    employeeId: "employee-fabio",
    status: "closed",
    resolution: "agent",
    messages: [
      { minutesAgo: 70, from: "employee", text: "Como faço para pedir licença do Figma?" },
      {
        minutesAgo: 70,
        from: "agent",
        text: "Seu pedido REQ-10450 já foi aprovado e está aguardando a liberação da licença.",
        trace: seedTrace({
          intent: "ticket_status",
          rationale: "Pergunta sobre pedido que já existe.",
          steps: ["consultou seus chamados"],
          finalAction: "answered",
          confidence: 0.86,
        }),
      },
      { minutesAgo: 68, from: "employee", text: "Isso resolveu, obrigado!" },
    ],
    events: [{ minutesAgo: 68, kind: "closed", detail: "Resolvida pelo agent" }],
  },
  {
    employeeId: "employee-gabriela",
    status: "closed",
    resolution: "agent",
    messages: [
      { minutesAgo: 1500, from: "employee", text: "Qual a senha do Wi-Fi de visitantes?" },
      {
        minutesAgo: 1500,
        from: "agent",
        text: "A senha da semana da rede Nexo-Visitantes fica na recepção do seu andar e no canal da unidade no Teams.",
        trace: seedTrace({
          intent: "question",
          rationale: "Dúvida coberta pela central de ajuda.",
          steps: ["buscou na central de ajuda"],
          finalAction: "answered",
          confidence: 0.93,
        }),
      },
    ],
    events: [{ minutesAgo: 1499, kind: "closed", detail: "Resolvida pelo agent" }],
  },
];

export function seedConversationsInto(database: AppDatabase, now: Date): void {
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  for (const seed of seedConversations) {
    const conversationId = randomUUID();
    const lastActivity = Math.min(...seed.messages.map((message) => message.minutesAgo));
    database
      .insert(conversations)
      .values({
        id: conversationId,
        employeeId: seed.employeeId,
        status: seed.status,
        handoffReason: seed.handoff?.reason ?? null,
        handoffSummary: seed.handoff?.summary ?? null,
        handoffConfidence: seed.handoff?.confidence ?? null,
        handoffQueue: seed.handoff?.queue ?? null,
        handoffDueAt: seed.handoff
          ? new Date(now.getTime() + seed.handoff.dueInMinutes * 60_000)
          : null,
        linkedTicketRef: seed.linkedTicketRef ?? null,
        messageCount: seed.messages.filter((message) => message.from === "employee").length,
        resolution: seed.resolution ?? null,
        createdAt: ago(Math.max(...seed.messages.map((message) => message.minutesAgo))),
        updatedAt: ago(lastActivity),
      })
      .run();
    for (const message of seed.messages) {
      const messageId = randomUUID();
      database
        .insert(messages)
        .values({
          id: messageId,
          conversationId,
          role: message.from,
          authorId: message.from === "employee" ? seed.employeeId : null,
          content: message.text,
          parts: [],
          createdAt: ago(message.minutesAgo),
        })
        .run();
      if (message.from === "agent") {
        database
          .insert(decisionTraces)
          .values({
            messageId,
            conversationId,
            intent: message.trace.understood.intent,
            finalAction: message.trace.decision.finalAction,
            confidence: message.trace.confidence?.score ?? null,
            costUsd: 0,
            latencyMs: 0,
            trace: message.trace,
            createdAt: ago(message.minutesAgo),
          })
          .run();
      }
    }
    for (const event of seed.events ?? []) {
      database
        .insert(conversationEvents)
        .values({
          conversationId,
          kind: event.kind,
          actorId: null,
          detail: event.detail,
          createdAt: ago(event.minutesAgo),
        })
        .run();
    }
  }
}
