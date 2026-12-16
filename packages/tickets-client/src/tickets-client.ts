import { type Queue, type Ticket, type TicketRef, ticketSchema, type Viewer } from "@nexo/core";
import { z } from "zod";
import {
  TicketNotFoundError,
  TicketRejectedError,
  TicketServiceUnavailableError,
  TransientFailure,
} from "./errors";
import { type BackoffPolicy, computeBackoffDelay } from "./resilience/backoff";
import { type CircuitBreaker, createCircuitBreaker } from "./resilience/circuit-breaker";

export type AttemptRecord = {
  operation: string;
  attempt: number;
  outcome: "ok" | "rejected" | "retry" | "failed";
  durationMs: number;
  reason: string | null;
};

export type AttemptObserver = (record: AttemptRecord) => void;

export type TicketsClientOptions = {
  baseUrl: string;
  token: string;
  timeoutMs?: number;
  backoff?: BackoffPolicy;
  breaker?: CircuitBreaker;
  random?: () => number;
  sleep?: (milliseconds: number) => Promise<void>;
  fetch?: typeof fetch;
};

export type NewTicketInput = Omit<
  Ticket,
  | "ref"
  | "status"
  | "assignee"
  | "requesterId"
  | "createdAt"
  | "updatedAt"
  | "lastResponseAt"
  | "resolvedAt"
>;

export type TicketEvent = z.infer<typeof ticketEventSchema>;
export type HelpArticleMatch = z.infer<typeof articleMatchSchema>;

const ticketEventSchema = z.object({
  kind: z.enum(["created", "comment", "transferred", "reopened", "status_changed"]),
  author: z.string(),
  body: z.string(),
  createdAt: z.coerce.date(),
});
const articleMatchSchema = z.object({
  slug: z.string(),
  title: z.string(),
  body: z.string(),
  score: z.number(),
});
const ticketEnvelopeSchema = z.object({ ticket: ticketSchema });
const ticketListSchema = z.object({ tickets: z.array(ticketSchema) });
const ticketDetailSchema = z.object({ ticket: ticketSchema, events: z.array(ticketEventSchema) });
const articleSearchSchema = z.object({ articles: z.array(articleMatchSchema) });
const problemSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });

const transientStatuses = new Set([429, 502, 503, 504]);

type Request = {
  operation: string;
  method: "GET" | "POST";
  path: string;
  actor: Viewer;
  body?: unknown;
  idempotencyKey?: string;
};

type Configuration = Required<Omit<TicketsClientOptions, "breaker">>;

export function createTicketsClient(options: TicketsClientOptions) {
  const configuration: Configuration = {
    timeoutMs: 2000,
    backoff: { attempts: 3, baseDelayMs: 150, maxDelayMs: 1000 },
    random: Math.random,
    sleep: (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds)),
    fetch: globalThis.fetch,
    ...options,
  };
  const breaker =
    options.breaker ??
    createCircuitBreaker({ failureThreshold: 5, cooldownMs: 10_000, now: () => Date.now() });
  return buildClient(configuration, breaker, () => undefined);
}

function buildClient(
  configuration: Configuration,
  breaker: CircuitBreaker,
  observe: AttemptObserver,
) {
  async function send<Value>(request: Request, schema: z.ZodType<Value>): Promise<Value> {
    for (let attempt = 1; ; attempt += 1) {
      if (!breaker.tryAcquire()) {
        observe({
          operation: request.operation,
          attempt,
          outcome: "failed",
          durationMs: 0,
          reason: "circuit_open",
        });
        throw new TicketServiceUnavailableError("circuit_open", attempt - 1);
      }
      const startedAt = performance.now();
      const elapsed = () => Math.round(performance.now() - startedAt);
      try {
        const value = schema.parse(await sendOnce(configuration, request));
        breaker.recordSuccess();
        observe({
          operation: request.operation,
          attempt,
          outcome: "ok",
          durationMs: elapsed(),
          reason: null,
        });
        return value;
      } catch (error) {
        if (!(error instanceof TransientFailure)) {
          breaker.recordSuccess();
          observe({
            operation: request.operation,
            attempt,
            outcome: "rejected",
            durationMs: elapsed(),
            reason: null,
          });
          throw error;
        }
        breaker.recordFailure();
        const isLastAttempt = attempt >= configuration.backoff.attempts;
        observe({
          operation: request.operation,
          attempt,
          outcome: isLastAttempt ? "failed" : "retry",
          durationMs: elapsed(),
          reason: error.reason,
        });
        if (isLastAttempt) {
          throw new TicketServiceUnavailableError(error.reason, attempt, { cause: error });
        }
        await configuration.sleep(
          computeBackoffDelay(configuration.backoff, attempt, configuration.random),
        );
      }
    }
  }

  return {
    get circuitState() {
      return breaker.state;
    },

    withObserver(observer: AttemptObserver) {
      return buildClient(configuration, breaker, observer);
    },

    async listTickets(
      actor: Viewer,
      filter: { status?: "open" | "resolved" | "all"; requesterId?: string } = {},
    ): Promise<Ticket[]> {
      const query = new URLSearchParams(filter).toString();
      const path = query ? `/tickets?${query}` : "/tickets";
      return (
        await send({ operation: "listTickets", method: "GET", path, actor }, ticketListSchema)
      ).tickets;
    },

    getTicket(actor: Viewer, ref: TicketRef): Promise<{ ticket: Ticket; events: TicketEvent[] }> {
      return send(
        { operation: "getTicket", method: "GET", path: `/tickets/${ref}`, actor },
        ticketDetailSchema,
      );
    },

    async createTicket(
      actor: Viewer,
      input: NewTicketInput,
      idempotencyKey: string,
    ): Promise<Ticket> {
      const request = {
        operation: "createTicket",
        method: "POST",
        path: "/tickets",
        actor,
        body: input,
        idempotencyKey,
      } as const;
      return (await send(request, ticketEnvelopeSchema)).ticket;
    },

    async addComment(
      actor: Viewer,
      ref: TicketRef,
      body: string,
      idempotencyKey: string,
    ): Promise<Ticket> {
      const request = {
        operation: "addComment",
        method: "POST",
        path: `/tickets/${ref}/comments`,
        actor,
        body: { body },
        idempotencyKey,
      } as const;
      return (await send(request, ticketEnvelopeSchema)).ticket;
    },

    async reopenTicket(
      actor: Viewer,
      ref: TicketRef,
      reason: string,
      idempotencyKey: string,
    ): Promise<Ticket> {
      const request = {
        operation: "reopenTicket",
        method: "POST",
        path: `/tickets/${ref}/reopen`,
        actor,
        body: { reason },
        idempotencyKey,
      } as const;
      return (await send(request, ticketEnvelopeSchema)).ticket;
    },

    async transferTicket(
      actor: Viewer,
      ref: TicketRef,
      transfer: { queue?: Queue; summary: string },
      idempotencyKey: string,
    ): Promise<Ticket> {
      const request = {
        operation: "transferTicket",
        method: "POST",
        path: `/tickets/${ref}/transfer`,
        actor,
        body: transfer,
        idempotencyKey,
      } as const;
      return (await send(request, ticketEnvelopeSchema)).ticket;
    },

    async searchHelpCenter(actor: Viewer, query: string, limit = 3): Promise<HelpArticleMatch[]> {
      const path = `/help-center/articles?${new URLSearchParams({ query, limit: String(limit) })}`;
      return (
        await send(
          { operation: "searchHelpCenter", method: "GET", path, actor },
          articleSearchSchema,
        )
      ).articles;
    },
  };
}

export type TicketsClient = ReturnType<typeof createTicketsClient>;

async function sendOnce(configuration: Configuration, request: Request): Promise<unknown> {
  const { status, text } = await fetchText(configuration, request);
  const body = parseJson(text);
  if (status >= 200 && status < 300) {
    return body;
  }
  const problem = problemSchema.safeParse(body);
  const code = problem.success ? problem.data.error.code : `http_${status}`;
  if (transientStatuses.has(status) || code === "idempotency_in_progress") {
    throw new TransientFailure("unavailable");
  }
  if (status === 404) {
    throw new TicketNotFoundError(request.path);
  }
  throw new TicketRejectedError(code, problem.success ? problem.data.error.message : text, status);
}

async function fetchText(
  configuration: Configuration,
  request: Request,
): Promise<{ status: number; text: string }> {
  try {
    const response = await configuration.fetch(
      new URL(`/api${request.path}`, configuration.baseUrl),
      {
        method: request.method,
        headers: {
          authorization: `Bearer ${configuration.token}`,
          ...(request.actor.role === "employee"
            ? { "x-requester-id": request.actor.employeeId }
            : { "x-analyst-id": request.actor.analystId }),
          ...(request.body === undefined ? {} : { "content-type": "application/json" }),
          ...(request.idempotencyKey ? { "idempotency-key": request.idempotencyKey } : {}),
        },
        ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
        signal: AbortSignal.timeout(configuration.timeoutMs),
      },
    );
    return { status: response.status, text: await response.text() };
  } catch (error) {
    const isTimeout = error instanceof DOMException && error.name === "TimeoutError";
    throw new TransientFailure(isTimeout ? "timeout" : "network", { cause: error });
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
