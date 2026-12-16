import { z } from "zod";
import { policy } from "../policy.config";
import { prioritySchema } from "../priority/priority";

export const ticketTypeSchema = z.enum(["INC", "REQ"]);
export type TicketType = z.infer<typeof ticketTypeSchema>;

export const ticketCategorySchema = z.enum(policy.categories.map((category) => category.id));
export type TicketCategory = z.infer<typeof ticketCategorySchema>;

export const queueSchema = z.enum(policy.queues.map((queue) => queue.id));
export type Queue = z.infer<typeof queueSchema>;

export const impactSchema = z.enum(["individual", "team", "company"]);
export type Impact = z.infer<typeof impactSchema>;

export const ticketStatusSchema = z.enum([
  "new",
  "waiting_analyst",
  "in_progress",
  "approved",
  "resolved",
]);
export type TicketStatus = z.infer<typeof ticketStatusSchema>;

export const ticketRefPattern = /^(INC|REQ)-\d{5}$/;
export const ticketRefSchema = z.string().regex(ticketRefPattern);
export type TicketRef = z.infer<typeof ticketRefSchema>;

export const ticketSchema = z.object({
  ref: ticketRefSchema,
  type: ticketTypeSchema,
  category: ticketCategorySchema,
  priority: prioritySchema,
  status: ticketStatusSchema,
  title: z.string(),
  description: z.string(),
  affected: impactSchema,
  requesterId: z.string(),
  queue: queueSchema,
  assignee: z.string().nullable(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  lastResponseAt: z.coerce.date().nullable(),
  resolvedAt: z.coerce.date().nullable(),
});
export type Ticket = z.infer<typeof ticketSchema>;

export const ticketStatusLabels: Record<TicketStatus, string> = {
  new: "Aberto",
  waiting_analyst: "Aguardando analista",
  in_progress: "Em andamento",
  approved: "Aprovado",
  resolved: "Resolvido",
};

export const impactLabels: Record<Impact, string> = {
  individual: "Somente você",
  team: "Sua equipe",
  company: "Toda a empresa",
};

export function isTicketOpen(ticket: Pick<Ticket, "status">): boolean {
  return ticket.status !== "resolved";
}

export function labelCategory(category: TicketCategory): string {
  return policy.categories.find((entry) => entry.id === category)?.label ?? category;
}

export function labelQueue(queue: Queue): string {
  return policy.queues.find((entry) => entry.id === queue)?.label ?? queue;
}

export function queueForCategory(category: TicketCategory): Queue {
  return policy.categories.find((entry) => entry.id === category)?.queue ?? policy.defaultQueue;
}
