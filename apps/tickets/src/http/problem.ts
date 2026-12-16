import { z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";

export const problemSchema = z
  .object({ error: z.object({ code: z.string(), message: z.string() }) })
  .openapi("Problem");

export function problem<Status extends ContentfulStatusCode>(
  context: Context,
  status: Status,
  code: string,
  message: string,
) {
  return context.json({ error: { code, message } }, status);
}
