import { employeeFromSession, unauthorized } from "@/server/auth/route-access";
import { conversationEventStream } from "@/server/realtime/event-stream";

export async function GET(request: Request) {
  const employee = await employeeFromSession();
  if (!employee) {
    return unauthorized();
  }
  return conversationEventStream(request, (change) => change.employeeId === employee.id);
}
