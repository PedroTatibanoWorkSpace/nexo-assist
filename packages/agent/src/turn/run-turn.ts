import type { LanguageModelV4 } from "@ai-sdk/provider";
import {
  type ConfidenceAssessment,
  type DecisionTrace,
  type HandoffReason,
  isTicketOpen,
  planTurn,
  policy,
  type Queue,
  type RuleFiring,
  reviewResponse,
  routeHandoff,
  type Ticket,
  type TicketRef,
  type Triage,
  type TurnAction,
  ticketRefSchema,
} from "@nexo/core";
import type { TicketsClient } from "@nexo/tickets-client";
import type { ConversationTurn } from "../conversation/conversation-turn";
import type { MessagePart } from "../conversation/message-parts";
import type { ModelProfile } from "../model/model-catalog";
import { addUsage, type ModelUsage } from "../model/model-usage";
import { renderTurnContext } from "../prompts/turn-context";
import { runResponder } from "../responder/run-responder";
import { buildTools } from "../tools/build-tools";
import type { DraftStore, Requester } from "../tools/tool-context";
import { runTriage, triagePromptVersion } from "../triage/run-triage";
import { buildTrace } from "./build-trace";
import { composeHandoffMessage, overdueOptions, unavailableMessage } from "./handoff-message";
import { responderPromptVersion } from "./prompt-versions";
import { decideFinalAction, inferProposedAction } from "./turn-actions";
import { createTurnRecorder, type TurnEvent } from "./turn-recorder";

export type TurnInput = {
  requester: Requester;
  message: string;
  history: ConversationTurn[];
  summary: string;
  consecutiveUnclearTurns: number;
  model: LanguageModelV4;
  profile: ModelProfile;
  tickets: TicketsClient;
  drafts: DraftStore;
  now: () => Date;
  onEvent: (event: TurnEvent) => void;
  signal?: AbortSignal;
};

export type TurnHandoff = {
  reason: HandoffReason;
  queue: Queue;
  summary: string;
  confidence: number | null;
  ticketRef: TicketRef | null;
};

export type TurnResult = {
  text: string;
  parts: MessagePart[];
  trace: DecisionTrace;
  handoff: TurnHandoff | null;
  conversationSummary: string;
  isUnclear: boolean;
};

export async function runTurn(input: TurnInput): Promise<TurnResult> {
  const startedAt = performance.now();
  const recorder = createTurnRecorder(input.onEvent);
  const seenTickets = new Map<TicketRef, Ticket>();
  const triageOutcome = await runTriage({ ...input, now: input.now() });
  let usage: ModelUsage = triageOutcome.usage;

  const finish = (outcome: {
    text: string;
    triage: Triage | null;
    proposedAction: TurnAction | null;
    finalAction: TurnAction;
    handoff: TurnHandoff | null;
    confidence: ConfidenceAssessment | null;
    rules: RuleFiring[];
    promptVersion: string;
  }): TurnResult => ({
    text: outcome.text,
    parts: recorder.parts,
    handoff: outcome.handoff,
    conversationSummary: outcome.triage?.conversationSummary ?? input.summary,
    isUnclear: outcome.triage?.intent === "unclear",
    trace: buildTrace({
      ...outcome,
      rationaleWithoutTriage:
        triageOutcome.status === "failed" ? `A triagem falhou (${triageOutcome.failure}).` : "",
      steps: recorder.steps,
      handoff: outcome.handoff && { reason: outcome.handoff.reason, queue: outcome.handoff.queue },
      usage,
      model: input.profile.id,
      latencyMs: Math.round(performance.now() - startedAt),
    }),
  });

  const ticketInFocus = (triage: Triage | null): TicketRef | null =>
    recorder.evidence.requestedHandoff?.ticketRef ??
    ticketRefSchema.safeParse(triage?.ticketRef).data ??
    recorder.evidence.overdueTicketRefs.at(-1) ??
    null;

  const handOff = (
    reason: HandoffReason,
    queue: Queue,
    prefix: string,
    confidence: number | null,
  ) => {
    const handoffText = composeHandoffMessage(reason, queue);
    recorder.streamText(prefix ? `\n\n${handoffText}` : handoffText);
    return {
      text: prefix ? `${prefix}\n\n${handoffText}` : handoffText,
      handoff: {
        reason,
        queue,
        summary:
          recorder.evidence.requestedHandoff?.summary ||
          (triageOutcome.status === "ok" ? triageOutcome.triage.conversationSummary : "") ||
          input.message,
        confidence,
        ticketRef: ticketInFocus(triageOutcome.status === "ok" ? triageOutcome.triage : null),
      },
    };
  };

  if (triageOutcome.status === "failed") {
    return finish({
      ...handOff("model_failure", policy.defaultQueue, "", null),
      triage: null,
      proposedAction: null,
      finalAction: "handed_off",
      confidence: null,
      rules: [],
      promptVersion: triagePromptVersion,
    });
  }

  const { triage } = triageOutcome;
  const plan = planTurn(triage, {
    openTicketCount: 0,
    consecutiveUnclearTurns: input.consecutiveUnclearTurns,
  });
  const common = { triage, confidence: plan.confidence, promptVersion: triagePromptVersion };

  if (plan.action === "redirect") {
    recorder.streamText(plan.message);
    return finish({
      ...common,
      text: plan.message,
      proposedAction: "redirected",
      finalAction: "redirected",
      handoff: null,
      rules: plan.rules,
    });
  }
  if (plan.action === "handoff") {
    const queue = routeHandoff({
      category: triage.category,
      priority: plan.reason === "critical" ? "critical" : null,
    });
    const summary = triage.conversationSummary || input.message;
    const { text } = handOff(plan.reason, queue, "", plan.confidence.score);
    return finish({
      ...common,
      text,
      proposedAction: "handed_off",
      finalAction: "handed_off",
      handoff: {
        reason: plan.reason,
        queue,
        summary,
        confidence: plan.confidence.score,
        ticketRef: ticketInFocus(triage),
      },
      rules: plan.rules,
    });
  }

  const responder = await runResponder({
    model: input.model,
    profile: input.profile,
    history: input.history,
    context: renderTurnContext(input.requester, triage.conversationSummary, input.now()),
    message: input.message,
    tools: buildTools(plan.tools, {
      requester: input.requester,
      tickets: input.tickets,
      drafts: input.drafts,
      now: input.now,
      recorder,
      seenTickets,
    }),
    recorder,
    requiresTool: plan.requiresTool,
    ...(input.signal ? { signal: input.signal } : {}),
  });
  usage = addUsage(usage, responder.usage);
  const responderCommon = { ...common, promptVersion: responderPromptVersion };

  if (responder.status === "failed") {
    const queue = routeHandoff({
      category: triage.category,
      priority: recorder.evidence.draftPriority,
    });
    return finish({
      ...responderCommon,
      ...handOff("model_failure", queue, "", null),
      proposedAction: inferProposedAction(recorder.evidence, recorder.parts),
      finalAction: "handed_off",
      rules: [...plan.rules, ...recorder.rules],
    });
  }

  let text = responder.text;
  if (text === "" && recorder.evidence.isTicketServiceUnavailable) {
    text = unavailableMessage;
    recorder.streamText(text);
  }

  const openSeen = [...seenTickets.values()].filter(isTicketOpen).length;
  const review = reviewResponse(
    triage,
    { openTicketCount: openSeen, consecutiveUnclearTurns: input.consecutiveUnclearTurns },
    {
      calledTools: recorder.evidence.calledTools,
      overdueTicketRefs: recorder.evidence.overdueTicketRefs,
      draftPriority: recorder.evidence.draftPriority,
      requestedHandoff: recorder.evidence.requestedHandoff?.reason ?? null,
    },
  );
  const proposedAction = inferProposedAction(recorder.evidence, recorder.parts);
  const rules = [
    ...plan.rules,
    ...recorder.rules,
    ...privacyRule(seenTickets, input.requester),
    ...review.rules,
  ];
  const decided = { ...responderCommon, confidence: review.confidence, proposedAction, rules };

  if (review.handoff.kind === "transfer") {
    const queue = routeHandoff({
      category: triage.category,
      priority: recorder.evidence.draftPriority,
    });
    return finish({
      ...decided,
      ...handOff(review.handoff.reason, queue, text, review.confidence.score),
      finalAction: "handed_off",
    });
  }
  if (review.handoff.kind === "offer" && !offersAnalyst(recorder.parts)) {
    recorder.addPart({ type: "options", question: null, options: overdueOptions });
  }
  return finish({
    ...decided,
    text,
    finalAction: decideFinalAction(proposedAction, review.handoff),
    handoff: null,
  });
}

function offersAnalyst(parts: MessagePart[]): boolean {
  const [talkToAnalyst] = overdueOptions;
  return parts.some(
    (part) => part.type === "options" && part.options.some((option) => option === talkToAnalyst),
  );
}

function privacyRule(seenTickets: Map<TicketRef, Ticket>, requester: Requester): RuleFiring[] {
  return seenTickets.size === 0
    ? []
    : [
        {
          rule: "R6",
          detail: `Consultou só chamados de ${requester.name}, pela identidade da sessão.`,
        },
      ];
}
