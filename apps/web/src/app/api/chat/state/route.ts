import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { loadEmployeeChat } from "@/server/conversations/load-employee-chat";
import { database } from "@/server/database/connection";

export async function GET() {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  return Response.json(loadEmployeeChat(database(), employee.id), {
    headers: { "cache-control": "no-store" },
  });
}
