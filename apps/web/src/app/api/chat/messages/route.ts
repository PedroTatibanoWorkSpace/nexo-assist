import { z } from "zod";
import type { ChatStreamEvent } from "@/conversation/chat-contract";
import { chatDependencies } from "@/server/agent/chat-dependencies";
import { logger } from "@/server/agent/logger";
import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { handleEmployeeMessage } from "@/server/conversations/handle-employee-message";
import { database } from "@/server/database/connection";
import { clientAddress, consumeRateLimit, rateLimits } from "@/server/rate-limit/rate-limiter";

const bodySchema = z.object({ text: z.string().max(10_000) });

export async function POST(request: Request) {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  const now = new Date();
  const limits = [
    consumeRateLimit(database(), `chat:employee:${employee.id}`, rateLimits.chatPerEmployee, now),
    consumeRateLimit(
      database(),
      `chat:address:${clientAddress(request.headers)}`,
      rateLimits.chatPerAddress,
      now,
    ),
  ];
  const blocked = limits.find((limit) => !limit.isAllowed);
  if (blocked) {
    return Response.json(
      { error: "Muitas mensagens em pouco tempo. Espere alguns segundos e tente de novo." },
      { status: 429, headers: { "retry-after": String(blocked.retryAfterSeconds) } },
    );
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Mensagem inválida." }, { status: 400 });
  }

  const encoder = new TextEncoder();
  let isClosed = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ChatStreamEvent) => {
        if (!isClosed) {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        }
      };
      try {
        await handleEmployeeMessage(employee, body.data.text, chatDependencies(), emit);
      } catch (error) {
        logger.error({ event: "turn_failed", employeeId: employee.id, error: String(error) });
        emit({
          type: "rejected",
          reason: "Algo deu errado do nosso lado. Tente de novo em instantes.",
        });
      }
      if (!isClosed) {
        isClosed = true;
        controller.close();
      }
    },
    cancel() {
      isClosed = true;
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
