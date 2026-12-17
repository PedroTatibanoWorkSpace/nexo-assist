import type {
  HandoffReason,
  Priority,
  RuleFiring,
  TicketRef,
  ToolName,
  ToolStep,
} from "@nexo/core";
import type { MessagePart } from "../conversation/message-parts";

export type TurnEvent =
  | { type: "step"; step: ToolStep }
  | { type: "part"; part: MessagePart }
  | { type: "text"; delta: string };

export type TurnEvidence = {
  calledTools: ToolName[];
  overdueTicketRefs: string[];
  draftPriority: Priority | null;
  requestedHandoff: { reason: HandoffReason; summary: string; ticketRef: TicketRef | null } | null;
  isTicketServiceUnavailable: boolean;
  isDeclined: boolean;
};

export function createTurnRecorder(emit: (event: TurnEvent) => void) {
  const steps: ToolStep[] = [];
  const rules: RuleFiring[] = [];
  const parts: MessagePart[] = [];
  const evidence: TurnEvidence = {
    calledTools: [],
    overdueTicketRefs: [],
    draftPriority: null,
    requestedHandoff: null,
    isTicketServiceUnavailable: false,
    isDeclined: false,
  };

  return {
    steps,
    rules,
    parts,
    evidence,

    recordStep(step: ToolStep): void {
      steps.push(step);
      emit({ type: "step", step });
    },

    recordRule(firing: RuleFiring): void {
      rules.push(firing);
    },

    addPart(part: MessagePart): void {
      parts.push(part);
      emit({ type: "part", part });
    },

    noteToolCall(tool: ToolName): void {
      evidence.calledTools.push(tool);
    },

    streamText(delta: string): void {
      emit({ type: "text", delta });
    },
  };
}

export type TurnRecorder = ReturnType<typeof createTurnRecorder>;
