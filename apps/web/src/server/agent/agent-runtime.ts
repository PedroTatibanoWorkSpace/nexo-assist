import "server-only";
import { type ResolvedModel, resolveModel } from "@nexo/agent";
import { createTicketsClient, type TicketsClient } from "@nexo/tickets-client";
import { environment } from "../env";

let model: ResolvedModel | undefined;
let tickets: TicketsClient | undefined;

export function agentModel(): ResolvedModel {
  model ??= resolveModel(environment().AGENT_MODEL, environment().ANTHROPIC_API_KEY);
  return model;
}

export function ticketsClient(): TicketsClient {
  tickets ??= createTicketsClient({
    baseUrl: environment().TICKETS_SERVICE_URL,
    token: environment().TICKETS_SERVICE_TOKEN,
  });
  return tickets;
}
