import { type ConversationChange, subscribeToConversationChanges } from "./conversation-bus";

const heartbeatMs = 20_000;

export function conversationEventStream(
  request: Request,
  isRelevant: (change: ConversationChange) => boolean,
): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (payload: string) => controller.enqueue(encoder.encode(payload));
      send("retry: 3000\n\n");
      const unsubscribe = subscribeToConversationChanges((change) => {
        if (isRelevant(change)) {
          send(`data: ${JSON.stringify({ conversationId: change.conversationId })}\n\n`);
        }
      });
      const heartbeat = setInterval(() => send(": keep-alive\n\n"), heartbeatMs);
      request.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        unsubscribe();
        controller.close();
      });
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
    },
  });
}
