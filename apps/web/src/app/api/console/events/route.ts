import { analystFromSession, unauthorized } from "@/server/auth/route-access";
import { conversationEventStream } from "@/server/realtime/event-stream";

export async function GET(request: Request) {
  const analyst = await analystFromSession();
  if (!analyst) {
    return unauthorized();
  }
  return conversationEventStream(request, () => true);
}
