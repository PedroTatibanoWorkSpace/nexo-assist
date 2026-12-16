import type { ToolName } from "@nexo/core";
import {
  type AttemptRecord,
  TicketNotFoundError,
  TicketRejectedError,
  TicketServiceUnavailableError,
  type TicketsClient,
} from "@nexo/tickets-client";
import type { ToolContext } from "./tool-context";

export type ToolFailure = { error: string; message: string };

export async function runToolStep<Output>(
  context: ToolContext,
  tool: ToolName,
  label: string,
  operation: (tickets: TicketsClient) => Promise<Output>,
  blockedBy: (output: Output) => string | null = () => null,
): Promise<Output | ToolFailure> {
  const attempts: AttemptRecord[] = [];
  const tickets = context.tickets.withObserver((record) => attempts.push(record));
  const startedAt = performance.now();
  const finish = (outcome: "ok" | "error" | "blocked", detail: string | null) =>
    context.recorder.recordStep({
      tool,
      label,
      durationMs: Math.round(performance.now() - startedAt),
      attempts: attempts.length,
      outcome,
      detail,
    });

  context.recorder.noteToolCall(tool);
  try {
    const output = await operation(tickets);
    const blockedReason = blockedBy(output);
    finish(blockedReason === null ? "ok" : "blocked", blockedReason);
    return output;
  } catch (error) {
    const failure = describeFailure(error);
    if (failure === null) {
      throw error;
    }
    if (error instanceof TicketServiceUnavailableError) {
      context.recorder.evidence.isTicketServiceUnavailable = true;
    }
    finish("error", failure.message);
    return failure;
  }
}

function describeFailure(error: unknown): ToolFailure | null {
  if (error instanceof TicketServiceUnavailableError) {
    return {
      error: "ticket_service_unavailable",
      message: `O sistema de chamados não respondeu depois de ${error.attempts} tentativa(s).`,
    };
  }
  if (error instanceof TicketNotFoundError) {
    return {
      error: "not_found",
      message: "Chamado não encontrado entre os chamados deste funcionário.",
    };
  }
  if (error instanceof TicketRejectedError) {
    return { error: error.code, message: error.message };
  }
  return null;
}

export function isToolFailure(value: unknown): value is ToolFailure {
  return typeof value === "object" && value !== null && "error" in value;
}
