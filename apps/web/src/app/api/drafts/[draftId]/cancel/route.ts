import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { database } from "@/server/database/connection";
import { cancelDraft } from "@/server/drafts/decide-draft";
import { draftResponse } from "@/server/drafts/draft-response";

export async function POST(
  _request: Request,
  context: RouteContext<"/api/drafts/[draftId]/cancel">,
) {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  const { draftId } = await context.params;
  return draftResponse(
    cancelDraft(employee, draftId, { database: database(), now: () => new Date() }),
  );
}
