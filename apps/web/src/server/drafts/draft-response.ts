import type { DraftDecision } from "./decide-draft";

const statusCodes: Record<DraftDecision["status"], number> = {
  confirmed: 200,
  cancelled: 200,
  not_found: 404,
  rejected: 409,
  unavailable: 503,
};

export function draftResponse(decision: DraftDecision): Response {
  return Response.json(decision, { status: statusCodes[decision.status] });
}
