import { z } from "zod";
import type { ChatStreamEvent } from "@/conversation/chat-contract";
import { chatDependencies } from "@/server/agent/chat-dependencies";
import { logger } from "@/server/agent/logger";
import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { handleEmployeeMessage } from "@/server/conversations/handle-employee-message";

const bodySchema = z.object({ text: z.string().max(10_000) });

export async function POST(request: Request) {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Mensagem inválida." }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ChatStreamEvent) =>
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        await handleEmployeeMessage(
          employee,
          body.data.text,
          chatDependencies(),
          emit,
          request.signal,
        );
      } catch (error) {
        logger.error({ event: "turn_failed", employeeId: employee.id, error: String(error) });
        emit({
          type: "rejected",
          reason: "Algo deu errado do nosso lado. Tente de novo em instantes.",
        });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
