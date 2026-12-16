import { seededAt, startTestServer, testToken } from "@nexo/tickets/testing";
import { createCircuitBreaker, createTicketsClient } from "@nexo/tickets-client";
import type { ConversationTurn } from "../conversation/conversation-turn";
import { modelProfile, scriptedModelId } from "../model/model-catalog";
import type { DraftProposal, Requester } from "../tools/tool-context";
import { runTurn } from "../turn/run-turn";
import type { TurnEvent } from "../turn/turn-recorder";
import { createScriptedModel, type ScriptedReply } from "./scripted-model";

const ana: Requester = {
  id: "employee-ana",
  name: "Ana Souza",
  department: "Financeiro",
  operatingSystem: "Windows 11",
};

type HarnessOptions = {
  legacy?: Parameters<typeof startTestServer>[0];
  history?: ConversationTurn[];
  consecutiveUnclearTurns?: number;
};

export async function playTurn(
  message: string,
  script: ScriptedReply,
  options: HarnessOptions = {},
) {
  const server = await startTestServer(options.legacy ?? {});
  const drafts: DraftProposal[] = [];
  const events: TurnEvent[] = [];
  try {
    const result = await runTurn({
      requester: ana,
      message,
      history: options.history ?? [],
      summary: "",
      consecutiveUnclearTurns: options.consecutiveUnclearTurns ?? 0,
      model: createScriptedModel(() => script),
      profile: modelProfile(scriptedModelId),
      tickets: createTicketsClient({
        baseUrl: server.url,
        token: testToken,
        sleep: async () => undefined,
        breaker: createCircuitBreaker({ failureThreshold: 100, cooldownMs: 1000, now: () => 0 }),
      }),
      drafts: {
        save: async (proposal) => {
          drafts.push(proposal);
          return `D-${380 + drafts.length}`;
        },
      },
      now: () => seededAt,
      onEvent: (event) => events.push(event),
    });
    const ticketsInService = server.database.query.tickets.findMany().sync();
    return { result, drafts, events, ticketsInService };
  } finally {
    await server.close();
  }
}
