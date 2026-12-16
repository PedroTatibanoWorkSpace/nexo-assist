import { swaggerUI } from "@hono/swagger-ui";
import { type Hook, OpenAPIHono } from "@hono/zod-openapi";
import type { TicketsDatabase } from "./database/connection";
import { createArticleRepository } from "./help-center/article-repository";
import { articleRoutes } from "./help-center/article-routes";
import { problem } from "./http/problem";
import { type ServiceEnv, serviceAuth } from "./http/service-auth";
import { idempotency } from "./idempotency/idempotency";
import { type LegacyBehavior, legacyInstability } from "./legacy/legacy-instability";
import type { Random } from "./legacy/seeded-random";
import { createTicketRepository } from "./tickets/ticket-repository";
import { ticketRoutes } from "./tickets/ticket-routes";

export type AppDependencies = {
  database: TicketsDatabase;
  serviceToken: string;
  legacy: LegacyBehavior;
  random: Random;
  now: () => Date;
};

export function createApp({ database, serviceToken, legacy, random, now }: AppDependencies) {
  const app = new OpenAPIHono<ServiceEnv>({ defaultHook: rejectInvalidRequest });

  app.get("/health", (context) => context.json({ status: "ok" }));
  app.doc("/openapi.json", {
    openapi: "3.1.0",
    info: {
      title: "Nexo: serviço de chamados",
      version: "1.0.0",
      description:
        "Simula o sistema de chamados legado. Toda rota exige o token de serviço e quem está agindo (X-Requester-Id ou X-Analyst-Id). POST exige Idempotency-Key.",
    },
  });
  app.get("/docs", swaggerUI({ url: "/openapi.json" }));

  const api = new OpenAPIHono<ServiceEnv>({ defaultHook: rejectInvalidRequest });
  api.use(serviceAuth(serviceToken), legacyInstability(legacy, random, now));
  api.route("/", ticketRoutes(createTicketRepository(database), idempotency(database, now), now));
  api.route("/", articleRoutes(createArticleRepository(database)));
  app.route("/api", api);
  app.notFound((context) => problem(context, 404, "route_not_found", "Rota inexistente."));
  return app;
}

const rejectInvalidRequest: Hook<unknown, ServiceEnv, string, unknown> = (validation, context) => {
  if (!validation.success) {
    return problem(
      context,
      400,
      "invalid_request",
      validation.error.issues[0]?.message ?? "Pedido inválido.",
    );
  }
  return undefined;
};
