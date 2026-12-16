import { startTestServer, testToken } from "@nexo/tickets/testing";
import { afterEach, describe, expect, it } from "vitest";
import { TicketNotFoundError, TicketRejectedError, TicketServiceUnavailableError } from "./errors";
import { createCircuitBreaker } from "./resilience/circuit-breaker";
import { type AttemptRecord, createTicketsClient } from "./tickets-client";

const ana = { role: "employee" as const, employeeId: "employee-ana" };
const servers: Array<{ close: () => Promise<void> }> = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

async function connect(legacy: Parameters<typeof startTestServer>[0], seed = 11, timeoutMs = 2000) {
  const server = await startTestServer(legacy, seed);
  servers.push(server);
  const attempts: AttemptRecord[] = [];
  let seedState = seed;
  const client = createTicketsClient({
    baseUrl: server.url,
    token: testToken,
    timeoutMs,
    sleep: async () => undefined,
    random: () => {
      seedState = (seedState * 16807) % 2147483647;
      return seedState / 2147483647;
    },
    breaker: createCircuitBreaker({ failureThreshold: 50, cooldownMs: 1000, now: () => 0 }),
  }).withObserver((record) => attempts.push(record));
  return { client, attempts, database: server.database };
}

const vpnTicket = {
  type: "INC" as const,
  category: "network_vpn" as const,
  priority: "high" as const,
  title: "VPN não conecta, erro 809",
  description: "O notebook com Windows 11 não conecta na VPN desde ontem.",
  affected: "individual" as const,
  queue: "N2" as const,
};

describe("tickets client against the unstable service", () => {
  it("retries transient failures and reports each attempt", async () => {
    const { client, attempts } = await connect({ failureRate: 0.5 }, 5);
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => client.listTickets(ana)),
    );
    expect(results.filter((result) => result.status === "fulfilled").length).toBeGreaterThan(15);
    expect(attempts.some((record) => record.outcome === "retry")).toBe(true);
    expect(attempts.filter((record) => record.outcome === "ok")).toHaveLength(
      results.filter((result) => result.status === "fulfilled").length,
    );
  });

  it("never creates a duplicate ticket, even with most answers lost", async () => {
    const { client, database } = await connect({ failureRate: 0.6 }, 9);
    const keys = Array.from({ length: 15 }, (_, index) => `D-${700 + index}`);
    for (const key of keys) {
      for (let confirmation = 0; confirmation < 4; confirmation += 1) {
        const outcome = await client
          .createTicket(ana, { ...vpnTicket, title: `VPN ${key}` }, key)
          .then(
            () => "created",
            (error: unknown) =>
              error instanceof TicketServiceUnavailableError ? "unavailable" : "other",
          );
        expect(outcome).not.toBe("other");
        if (outcome === "created") break;
      }
    }
    const created = database.query.tickets
      .findMany()
      .sync()
      .filter((ticket) => ticket.title.startsWith("VPN D-"));
    expect(new Set(created.map((ticket) => ticket.title)).size).toBe(created.length);
  });

  it("does not retry a ticket that is not the employee's", async () => {
    const { client, attempts } = await connect({});
    await expect(client.getTicket(ana, "INC-20322")).rejects.toBeInstanceOf(TicketNotFoundError);
    expect(attempts).toEqual([expect.objectContaining({ attempt: 1, outcome: "rejected" })]);
  });

  it("surfaces a business refusal with its code and no retry", async () => {
    const { client, attempts } = await connect({});
    const refusal = client.reopenTicket(ana, "INC-19410", "De novo.", "R-9");
    await expect(refusal).rejects.toMatchObject({ code: "reopen_window_expired" });
    await expect(refusal).rejects.toBeInstanceOf(TicketRejectedError);
    expect(attempts).toHaveLength(1);
  });

  it("gives up with a typed error after three attempts when the service is down", async () => {
    const { client, attempts } = await connect({ failureRate: 1 });
    await expect(client.listTickets(ana)).rejects.toMatchObject({
      name: "TicketServiceUnavailableError",
      reason: "unavailable",
      attempts: 3,
    });
    expect(attempts.map((record) => record.outcome)).toEqual(["retry", "retry", "failed"]);
  });

  it("aborts a request that hangs and tries again", async () => {
    const { client, attempts } = await connect({ timeoutRate: 1, hangMs: 500 }, 11, 100);
    await expect(client.listTickets(ana)).rejects.toMatchObject({ reason: "timeout", attempts: 3 });
    expect(attempts.every((record) => record.durationMs < 400)).toBe(true);
  });

  it("parses tickets and help articles into domain types", async () => {
    const { client } = await connect({});
    const [ticket] = await client.listTickets(ana, { status: "open" });
    expect(ticket?.createdAt).toBeInstanceOf(Date);
    const [article] = await client.searchHelpCenter(ana, "vpn erro 809");
    expect(article?.slug).toBe("vpn-erro-809");
  });
});

describe("circuit breaker in the client", () => {
  it("fails fast once the circuit opens during an outage", async () => {
    const server = await startTestServer({ failureRate: 1 });
    servers.push(server);
    const attempts: AttemptRecord[] = [];
    const client = createTicketsClient({
      baseUrl: server.url,
      token: testToken,
      sleep: async () => undefined,
      breaker: createCircuitBreaker({ failureThreshold: 3, cooldownMs: 60_000, now: () => 0 }),
    }).withObserver((record) => attempts.push(record));

    await expect(client.listTickets(ana)).rejects.toMatchObject({ reason: "unavailable" });
    await expect(client.listTickets(ana)).rejects.toMatchObject({
      reason: "circuit_open",
      attempts: 0,
    });
    expect(client.circuitState).toBe("open");
    expect(attempts.at(-1)).toMatchObject({ outcome: "failed", reason: "circuit_open" });
  });
});
