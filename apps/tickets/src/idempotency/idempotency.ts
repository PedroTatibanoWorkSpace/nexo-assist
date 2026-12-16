import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import type { MiddlewareHandler } from "hono";
import type { TicketsDatabase } from "../database/connection";
import { idempotencyKeys } from "../database/schema";
import { problem } from "../http/problem";
import type { Actor, ServiceEnv } from "../http/service-auth";

export function idempotency(
  database: TicketsDatabase,
  now: () => Date,
): MiddlewareHandler<ServiceEnv> {
  return async (context, next) => {
    const key = context.req.header("idempotency-key");
    if (!key) {
      return problem(
        context,
        400,
        "idempotency_key_required",
        "Envie o cabeçalho Idempotency-Key.",
      );
    }
    const actor = describeActor(context.get("actor"));
    const requestHash = createHash("sha256")
      .update(`${context.req.method} ${context.req.path}\n${await context.req.text()}`)
      .digest("hex");

    const stored = database
      .select()
      .from(idempotencyKeys)
      .where(eq(idempotencyKeys.key, key))
      .get();
    if (stored) {
      if (stored.actor !== actor || stored.requestHash !== requestHash) {
        return problem(
          context,
          422,
          "idempotency_key_reused",
          "Esta Idempotency-Key já foi usada em outro pedido.",
        );
      }
      if (stored.status === "in_progress" || stored.responseBody === null) {
        return problem(
          context,
          409,
          "idempotency_in_progress",
          "O mesmo pedido ainda está em andamento.",
        );
      }
      return new Response(stored.responseBody, {
        status: stored.responseStatus ?? 200,
        headers: { "content-type": "application/json", "idempotent-replayed": "true" },
      });
    }

    database
      .insert(idempotencyKeys)
      .values({ key, actor, requestHash, status: "in_progress", createdAt: now() })
      .run();
    await next();

    if (context.res.ok) {
      database
        .update(idempotencyKeys)
        .set({
          status: "completed",
          responseStatus: context.res.status,
          responseBody: await context.res.clone().text(),
        })
        .where(eq(idempotencyKeys.key, key))
        .run();
    } else {
      database.delete(idempotencyKeys).where(eq(idempotencyKeys.key, key)).run();
    }
    return context.res;
  };
}

function describeActor(actor: Actor): string {
  return actor.role === "employee" ? `employee:${actor.employeeId}` : `analyst:${actor.analystId}`;
}
