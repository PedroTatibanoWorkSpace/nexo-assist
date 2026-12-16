"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { analystFromSession } from "@/server/auth/route-access";
import { applyConsoleAction, sendAnalystMessage } from "@/server/console/console-actions";
import { database } from "@/server/database/connection";

const actionSchema = z.object({
  conversationId: z.uuid(),
  action: z.enum(["assume", "return", "close"]),
});
const replySchema = z.object({ conversationId: z.uuid(), text: z.string().max(2000) });

export async function actOnConversation(
  conversationId: unknown,
  action: unknown,
): Promise<string | null> {
  const analyst = await analystFromSession();
  if (!analyst) {
    return "Entre de novo como analista.";
  }
  const input = actionSchema.safeParse({ conversationId, action });
  if (!input.success) {
    return "Ação inválida.";
  }
  const outcome = applyConsoleAction(
    analyst,
    input.data.conversationId,
    input.data.action,
    database(),
    new Date(),
  );
  revalidatePath("/atendente");
  return outcome.status === "done" ? null : outcome.message;
}

export async function replyAsAnalyst(
  conversationId: unknown,
  text: unknown,
): Promise<string | null> {
  const analyst = await analystFromSession();
  if (!analyst) {
    return "Entre de novo como analista.";
  }
  const input = replySchema.safeParse({ conversationId, text });
  if (!input.success) {
    return "Mensagem inválida.";
  }
  const outcome = sendAnalystMessage(
    analyst,
    input.data.conversationId,
    input.data.text,
    database(),
    new Date(),
  );
  revalidatePath("/atendente");
  return outcome.status === "done" ? null : outcome.message;
}
