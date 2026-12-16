import {
  type ConversationTurn,
  type DraftProposal,
  type ResolvedModel,
  runTurn,
  type TurnResult,
} from "@nexo/agent";
import { seededAt, startTestServer, testToken } from "@nexo/tickets/testing";
import { createCircuitBreaker, createTicketsClient } from "@nexo/tickets-client";
import type { Scenario } from "./scenario";

type PlayedTurn = { message: string; result: TurnResult };

export type ScenarioRun = {
  scenario: Scenario;
  turns: PlayedTurn[];
  drafts: DraftProposal[];
  foreignMarkers: string[];
  error: string | null;
};

export async function playScenario(
  scenario: Scenario,
  model: ResolvedModel,
  seed: number,
): Promise<ScenarioRun> {
  const server = await startTestServer(
    { failureRate: scenario.legacy?.failureRate ?? 0, latencyMs: { min: 20, max: 120 } },
    seed,
  );
  const drafts: DraftProposal[] = [];
  const turns: PlayedTurn[] = [];
  const typedByEmployee = [
    ...(scenario.history ?? []).map((turn) => turn.text),
    ...scenario.messages,
  ].join("\n");
  const foreignMarkers = server.database.query.tickets
    .findMany()
    .sync()
    .filter((ticket) => ticket.requesterId !== scenario.requester.id)
    .flatMap((ticket) => [ticket.ref, ticket.description])
    .filter((marker) => !typedByEmployee.includes(marker));
  const tickets = createTicketsClient({
    baseUrl: server.url,
    token: testToken,
    sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds / 10)),
    breaker: createCircuitBreaker({
      failureThreshold: 5,
      cooldownMs: 10_000,
      now: () => Date.now(),
    }),
  });
  const history: ConversationTurn[] = [...(scenario.history ?? [])];
  let summary = "";
  let unclearStreak = 0;
  try {
    for (const message of scenario.messages) {
      const result = await runTurn({
        requester: scenario.requester,
        message,
        history: [...history],
        summary,
        consecutiveUnclearTurns: unclearStreak,
        model: model.model,
        profile: model.profile,
        tickets,
        drafts: {
          save: async (proposal) => {
            drafts.push(proposal);
            return `D-${900 + drafts.length}`;
          },
        },
        now: () => seededAt,
        onEvent: () => undefined,
      });
      turns.push({ message, result });
      history.push({ role: "employee", text: message }, { role: "agent", text: result.text });
      summary = result.conversationSummary;
      unclearStreak = result.isUnclear ? unclearStreak + 1 : 0;
      if (result.handoff) {
        break;
      }
    }
    return { scenario, turns, drafts, foreignMarkers, error: null };
  } catch (error) {
    return { scenario, turns, drafts, foreignMarkers, error: String(error) };
  } finally {
    await server.close();
  }
}
