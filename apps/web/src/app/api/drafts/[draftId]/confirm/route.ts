import { ticketsClient } from "@/server/agent/agent-runtime";
import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { database } from "@/server/database/connection";
import { confirmDraft } from "@/server/drafts/decide-draft";
import { draftResponse } from "@/server/drafts/draft-response";

export async function POST(
  _request: Request,
  context: RouteContext<"/api/drafts/[draftId]/confirm">,
) {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  const { draftId } = await context.params;
  const decision = await confirmDraft(employee, draftId, {
    database: database(),
    tickets: ticketsClient(),
    now: () => new Date(),
  });
  return draftResponse(decision);
}
