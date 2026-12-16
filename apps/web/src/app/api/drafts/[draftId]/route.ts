import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { database } from "@/server/database/connection";
import { draftEditSchema, editDraft } from "@/server/drafts/edit-draft";

const statusCodes = { saved: 200, not_found: 404, not_editable: 409 } as const;

export async function PATCH(request: Request, context: RouteContext<"/api/drafts/[draftId]">) {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  const edit = draftEditSchema.safeParse(await request.json().catch(() => null));
  if (!edit.success) {
    return Response.json(
      { error: edit.error.issues[0]?.message ?? "Edição inválida." },
      { status: 400 },
    );
  }
  const { draftId } = await context.params;
  const outcome = editDraft(employee, draftId, edit.data, database());
  return Response.json({ outcome }, { status: statusCodes[outcome] });
}
