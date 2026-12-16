import { timingSafeEqual } from "node:crypto";
import type { Viewer } from "@nexo/core";
import type { MiddlewareHandler } from "hono";
import { problem } from "./problem";

export type Actor = Viewer;

export type ServiceEnv = { Variables: { actor: Actor } };

export function serviceAuth(token: string): MiddlewareHandler<ServiceEnv> {
  const expected = Buffer.from(`Bearer ${token}`);
  return async (context, next) => {
    const received = Buffer.from(context.req.header("authorization") ?? "");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      return problem(context, 401, "unauthorized", "Token de serviço inválido.");
    }
    const actor = resolveActor(
      context.req.header("x-requester-id"),
      context.req.header("x-analyst-id"),
    );
    if (actor === null) {
      return problem(
        context,
        400,
        "actor_required",
        "Informe exatamente um de X-Requester-Id ou X-Analyst-Id.",
      );
    }
    context.set("actor", actor);
    return next();
  };
}

function resolveActor(
  requesterId: string | undefined,
  analystId: string | undefined,
): Actor | null {
  if (requesterId && !analystId) {
    return { role: "employee", employeeId: requesterId };
  }
  if (analystId && !requesterId) {
    return { role: "analyst", analystId };
  }
  return null;
}
