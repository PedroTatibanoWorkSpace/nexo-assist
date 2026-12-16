import { type ConversationChange, subscribeToConversationChanges } from "./conversation-bus";

const heartbeatMs = 20_000;

export function conversationEventStream(
  request: Request,
  isRelevant: (change: ConversationChange) => boolean,
): Response {
  const encoder = new TextEncoder();
  let stop: () => void = () => undefined;
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let isClosed = false;
      const send = (payload: string) => {
        if (!isClosed) {
          controller.enqueue(encoder.encode(payload));
        }
      };
      const unsubscribe = subscribeToConversationChanges((change) => {
        if (isRelevant(change)) {
          send(`data: ${JSON.stringify({ conversationId: change.conversationId })}\n\n`);
        }
      });
      const heartbeat = setInterval(() => send(": keep-alive\n\n"), heartbeatMs);
      stop = () => {
        if (isClosed) {
          return;
        }
        isClosed = true;
        clearInterval(heartbeat);
        unsubscribe();
        controller.close();
      };
      send("retry: 3000\n\n");
      request.signal.addEventListener("abort", stop);
    },
    cancel() {
      stop();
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
