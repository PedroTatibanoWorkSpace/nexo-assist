"use server";

import { revalidatePath } from "next/cache";
import { analystFromSession } from "@/server/auth/route-access";
import {
  applyConsoleAction,
  type ConsoleAction,
  sendAnalystMessage,
} from "@/server/console/console-actions";
import { database } from "@/server/database/connection";

export async function actOnConversation(
  conversationId: string,
  action: ConsoleAction,
): Promise<string | null> {
  const analyst = await analystFromSession();
  if (!analyst) {
    return "Entre de novo como analista.";
  }
  const outcome = applyConsoleAction(analyst, conversationId, action, database(), new Date());
  revalidatePath("/atendente");
  return outcome.status === "done" ? null : outcome.message;
}

export async function replyAsAnalyst(conversationId: string, text: string): Promise<string | null> {
  const analyst = await analystFromSession();
  if (!analyst) {
    return "Entre de novo como analista.";
  }
  const outcome = sendAnalystMessage(analyst, conversationId, text, database(), new Date());
  revalidatePath("/atendente");
  return outcome.status === "done" ? null : outcome.message;
}
