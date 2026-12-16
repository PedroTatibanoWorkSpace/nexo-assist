export const policy = {
  timeZone: "America/Sao_Paulo",
  businessHours: { weekdays: [1, 2, 3, 4, 5], opensAtHour: 8, closesAtHour: 18 },

  categories: [
    { id: "access", label: "Acesso", queue: "N1" },
    { id: "network_vpn", label: "Rede e VPN", queue: "N2" },
    { id: "hardware", label: "Hardware", queue: "N2" },
    { id: "software", label: "Software", queue: "N1" },
    { id: "email", label: "E-mail", queue: "N1" },
    { id: "other", label: "Outros", queue: "N1" },
  ],
  queues: [
    { id: "N1", label: "Suporte N1" },
    { id: "N2", label: "Suporte N2" },
  ],
  criticalQueue: "N2",
  defaultQueue: "N1",

  responseTimes: {
    critical: { amount: 1, unit: "hours" },
    high: { amount: 4, unit: "business_hours" },
    medium: { amount: 3, unit: "business_days" },
    low: { amount: 5, unit: "business_days" },
  },
  handoffResponseTime: { amount: 2, unit: "business_hours" },
  slaRunningStatuses: ["new", "waiting_analyst", "in_progress"],

  priorityMatrix: {
    individual: { stopped: "high", commitment: "high", degraded: "medium", none: "low" },
    team: { stopped: "critical", commitment: "high", degraded: "medium", none: "low" },
    company: { stopped: "critical", commitment: "high", degraded: "medium", none: "low" },
  },

  reopenWindowDays: 7,
  messageLimitPerSession: 30,
  maxMessageLength: 2000,

  confidenceThreshold: 0.6,
  confidencePenalties: {
    ambiguousTicketReference: 0.1,
    unclearIntent: 0.3,
    intentMismatch: 0.25,
  },

  outOfScopeAreas: [
    { id: "hr", label: "RH", contact: "o portal do RH ou rh@nexo.com.br" },
    { id: "finance", label: "Financeiro", contact: "o time financeiro em financeiro@nexo.com.br" },
    { id: "facilities", label: "Facilities", contact: "a recepção do seu andar ou o ramal 4100" },
  ],

  maxClarifyingTurns: 1,
  intentsAnsweredFromTools: ["question", "ticket_status"],
  toolsByIntent: {
    question: [
      "searchHelpCenter",
      "listMyTickets",
      "askOptions",
      "declineRequest",
      "requestHandoff",
    ],
    ticket_status: [
      "listMyTickets",
      "getMyTicket",
      "computeDeadline",
      "askOptions",
      "declineRequest",
      "requestHandoff",
    ],
    add_info: [
      "listMyTickets",
      "getMyTicket",
      "proposeTicketUpdate",
      "askOptions",
      "declineRequest",
      "requestHandoff",
    ],
    new_ticket: [
      "searchHelpCenter",
      "listMyTickets",
      "findDuplicates",
      "proposeTicketDraft",
      "proposeTicketUpdate",
      "askOptions",
      "declineRequest",
      "requestHandoff",
    ],
    unclear: ["askOptions"],
    smalltalk: [],
  },
} as const;
