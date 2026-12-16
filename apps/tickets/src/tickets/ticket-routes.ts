import { createRoute, OpenAPIHono, z } from "@hono/zod-openapi";
import { canReopen, canViewTicket, type Ticket } from "@nexo/core";
import type { MiddlewareHandler } from "hono";
import { problem, problemSchema } from "../http/problem";
import type { Actor, ServiceEnv } from "../http/service-auth";
import type { TicketEvent, TicketRepository } from "./ticket-repository";
import {
  commentBodySchema,
  createTicketBodySchema,
  listTicketsQuerySchema,
  reopenBodySchema,
  ticketEventResponseSchema,
  ticketRefParamSchema,
  ticketResponseSchema,
  transferBodySchema,
} from "./ticket-schemas";

const json = <T extends z.ZodType>(schema: T, description: string) => ({
  content: { "application/json": { schema } },
  description,
});

const idempotencyHeader = z.object({
  "idempotency-key": z
    .string()
    .min(1)
    .openapi({ description: "Repetir a chave devolve a mesma resposta." }),
});

const notFound = json(problemSchema, "Chamado inexistente ou de outro funcionário");
const conflict = json(problemSchema, "O estado do chamado não permite a operação");
const ticketEnvelope = z.object({ ticket: ticketResponseSchema });

const listTickets = createRoute({
  method: "get",
  path: "/tickets",
  tags: ["Chamados"],
  summary: "Lista chamados. Funcionário vê só os dele; analista pode filtrar por funcionário.",
  request: { query: listTicketsQuerySchema },
  responses: { 200: json(z.object({ tickets: z.array(ticketResponseSchema) }), "Chamados") },
});

const getTicket = createRoute({
  method: "get",
  path: "/tickets/{ref}",
  tags: ["Chamados"],
  summary: "Consulta um chamado com o histórico.",
  request: { params: ticketRefParamSchema },
  responses: {
    200: json(
      z.object({ ticket: ticketResponseSchema, events: z.array(ticketEventResponseSchema) }),
      "Chamado e histórico",
    ),
    404: notFound,
  },
});

const createTicket = (idempotent: MiddlewareHandler<ServiceEnv>) =>
  createRoute({
    middleware: [idempotent],
    method: "post",
    path: "/tickets",
    tags: ["Chamados"],
    summary: "Abre um chamado em nome do funcionário.",
    request: {
      headers: idempotencyHeader,
      body: { content: { "application/json": { schema: createTicketBodySchema } }, required: true },
    },
    responses: {
      201: json(ticketEnvelope, "Chamado criado"),
      403: json(problemSchema, "Só funcionários abrem chamados"),
    },
  });

const commentTicket = (idempotent: MiddlewareHandler<ServiceEnv>) =>
  createRoute({
    middleware: [idempotent],
    method: "post",
    path: "/tickets/{ref}/comments",
    tags: ["Chamados"],
    summary: "Acrescenta informação a um chamado aberto.",
    request: {
      params: ticketRefParamSchema,
      headers: idempotencyHeader,
      body: { content: { "application/json": { schema: commentBodySchema } }, required: true },
    },
    responses: { 201: json(ticketEnvelope, "Chamado atualizado"), 404: notFound, 409: conflict },
  });

const reopenTicket = (idempotent: MiddlewareHandler<ServiceEnv>) =>
  createRoute({
    middleware: [idempotent],
    method: "post",
    path: "/tickets/{ref}/reopen",
    tags: ["Chamados"],
    summary: "Reabre um chamado resolvido dentro da janela de reabertura.",
    request: {
      params: ticketRefParamSchema,
      headers: idempotencyHeader,
      body: { content: { "application/json": { schema: reopenBodySchema } }, required: true },
    },
    responses: { 200: json(ticketEnvelope, "Chamado reaberto"), 404: notFound, 409: conflict },
  });

const transferTicket = (idempotent: MiddlewareHandler<ServiceEnv>) =>
  createRoute({
    middleware: [idempotent],
    method: "post",
    path: "/tickets/{ref}/transfer",
    tags: ["Chamados"],
    summary: "Transfere o chamado para a fila de um analista, com resumo.",
    request: {
      params: ticketRefParamSchema,
      headers: idempotencyHeader,
      body: { content: { "application/json": { schema: transferBodySchema } }, required: true },
    },
    responses: { 200: json(ticketEnvelope, "Chamado transferido"), 404: notFound, 409: conflict },
  });

export function ticketRoutes(
  repository: TicketRepository,
  idempotent: MiddlewareHandler<ServiceEnv>,
  now: () => Date,
) {
  const findVisible = (actor: Actor, ref: string): Ticket | null => {
    const ticket = repository.find(ref);
    return ticket && canViewTicket(actor, ticket) ? ticket : null;
  };
  const ticketNotFound = "Chamado não encontrado.";

  return new OpenAPIHono<ServiceEnv>()
    .openapi(listTickets, (context) => {
      const actor = context.get("actor");
      const { status, requesterId } = context.req.valid("query");
      const owner = actor.role === "employee" ? actor.employeeId : (requesterId ?? null);
      return context.json(
        { tickets: repository.list({ requesterId: owner, status }).map(serializeTicket) },
        200,
      );
    })
    .openapi(getTicket, (context) => {
      const ticket = findVisible(context.get("actor"), context.req.valid("param").ref);
      if (!ticket) {
        return problem(context, 404, "ticket_not_found", ticketNotFound);
      }
      return context.json(
        {
          ticket: serializeTicket(ticket),
          events: repository.events(ticket.ref).map(serializeEvent),
        },
        200,
      );
    })
    .openapi(createTicket(idempotent), (context) => {
      const actor = context.get("actor");
      if (actor.role !== "employee") {
        return problem(
          context,
          403,
          "employee_only",
          "Só o funcionário abre chamado em nome dele.",
        );
      }
      const input = context.req.valid("json");
      const ticket = repository.create(
        { ...input, requesterId: actor.employeeId },
        "requester",
        now(),
      );
      return context.json({ ticket: serializeTicket(ticket) }, 201);
    })
    .openapi(commentTicket(idempotent), (context) => {
      const actor = context.get("actor");
      const ticket = findVisible(actor, context.req.valid("param").ref);
      if (!ticket) {
        return problem(context, 404, "ticket_not_found", ticketNotFound);
      }
      if (ticket.status === "resolved") {
        return problem(
          context,
          409,
          "ticket_resolved",
          "O chamado está resolvido. Reabra antes de complementar.",
        );
      }
      const moment = now();
      const isAnalyst = actor.role === "analyst";
      const updated = repository.update(
        ticket.ref,
        { updatedAt: moment, ...(isAnalyst ? { lastResponseAt: moment } : {}) },
        {
          kind: "comment",
          author: isAnalyst ? "analyst" : "requester",
          body: context.req.valid("json").body,
          createdAt: moment,
        },
      );
      return context.json({ ticket: serializeTicket(updated) }, 201);
    })
    .openapi(reopenTicket(idempotent), (context) => {
      const actor = context.get("actor");
      const ticket = findVisible(actor, context.req.valid("param").ref);
      if (!ticket || actor.role !== "employee") {
        return problem(context, 404, "ticket_not_found", ticketNotFound);
      }
      const moment = now();
      if (!canReopen(ticket, moment)) {
        return problem(
          context,
          409,
          "reopen_window_expired",
          "O chamado não pode mais ser reaberto.",
        );
      }
      const updated = repository.update(
        ticket.ref,
        { status: "waiting_analyst", resolvedAt: null, updatedAt: moment, lastResponseAt: moment },
        {
          kind: "reopened",
          author: "requester",
          body: context.req.valid("json").reason,
          createdAt: moment,
        },
      );
      return context.json({ ticket: serializeTicket(updated) }, 200);
    })
    .openapi(transferTicket(idempotent), (context) => {
      const ticket = findVisible(context.get("actor"), context.req.valid("param").ref);
      if (!ticket) {
        return problem(context, 404, "ticket_not_found", ticketNotFound);
      }
      if (ticket.status === "resolved") {
        return problem(context, 409, "ticket_resolved", "Chamado resolvido não é transferido.");
      }
      const moment = now();
      const { queue, summary } = context.req.valid("json");
      const updated = repository.update(
        ticket.ref,
        {
          status: ticket.status === "approved" ? "approved" : "waiting_analyst",
          queue: queue ?? ticket.queue,
          updatedAt: moment,
        },
        { kind: "transferred", author: "system", body: summary, createdAt: moment },
      );
      return context.json({ ticket: serializeTicket(updated) }, 200);
    });
}

function serializeTicket(ticket: Ticket) {
  return {
    ...ticket,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    lastResponseAt: ticket.lastResponseAt?.toISOString() ?? null,
    resolvedAt: ticket.resolvedAt?.toISOString() ?? null,
  };
}

function serializeEvent(event: TicketEvent) {
  return { ...event, createdAt: event.createdAt.toISOString() };
}
