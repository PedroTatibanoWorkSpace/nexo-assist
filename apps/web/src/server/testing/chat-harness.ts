import { createScriptedModel, modelCatalog, type Playbook, scriptedModelId } from "@nexo/agent";
import { seededAt, startTestServer, testToken } from "@nexo/tickets/testing";
import { createCircuitBreaker, createTicketsClient } from "@nexo/tickets-client";
import { eq } from "drizzle-orm";
import type { ChatStreamEvent } from "@/conversation/chat-contract";
import type { SessionUser } from "../auth/session";
import type { ChatDependencies } from "../conversations/handle-employee-message";
import { handleEmployeeMessage } from "../conversations/handle-employee-message";
import { openDatabase } from "../database/open-database";
import { users } from "../database/schema";
import { seedDatabase } from "../seed/seed-database";

export async function startChatHarness(
  playbook: Playbook,
  legacy: Parameters<typeof startTestServer>[0] = {},
) {
  const server = await startTestServer(legacy);
  const database = openDatabase(":memory:");
  seedDatabase(database, seededAt);
  const profile = modelCatalog[scriptedModelId];
  if (!profile) {
    throw new Error("Scripted model profile is missing");
  }
  const dependencies: ChatDependencies = {
    database,
    model: { model: createScriptedModel(playbook), profile },
    tickets: createTicketsClient({
      baseUrl: server.url,
      token: testToken,
      sleep: async () => undefined,
      breaker: createCircuitBreaker({ failureThreshold: 100, cooldownMs: 1000, now: () => 0 }),
    }),
    dailyBudgetUsd: 2,
    now: () => seededAt,
  };
  const employee = (id: string): SessionUser => {
    const user = database.select().from(users).where(eq(users.id, id)).get();
    if (!user) {
      throw new Error(`Unknown user ${id}`);
    }
    return user;
  };
  const send = async (
    from: SessionUser,
    text: string,
    overrides: Partial<ChatDependencies> = {},
  ) => {
    const events: ChatStreamEvent[] = [];
    await handleEmployeeMessage(from, text, { ...dependencies, ...overrides }, (event) =>
      events.push(event),
    );
    return events;
  };
  return { server, database, dependencies, employee, send, close: () => server.close() };
}
