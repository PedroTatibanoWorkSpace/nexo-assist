import type { Ticket } from "../ticket/ticket";

export function buildTicket(overrides: Partial<Ticket> = {}): Ticket {
  const createdAt = new Date("2026-12-14T10:00:00-03:00");
  return {
    ref: "INC-20001",
    type: "INC",
    category: "network_vpn",
    priority: "medium",
    status: "waiting_analyst",
    title: "VPN cai a cada meia hora",
    description: "A conexão da VPN cai sozinha e preciso reconectar.",
    affected: "individual",
    requesterId: "employee-ana",
    queue: "N2",
    assignee: null,
    createdAt,
    updatedAt: createdAt,
    lastResponseAt: null,
    resolvedAt: null,
    ...overrides,
  };
}
