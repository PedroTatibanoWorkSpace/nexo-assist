import { describe, expect, it } from "vitest";
import { createTestApp, testToken } from "../testing/create-test-app";

const ana = { employee: "employee-ana" };
const rafael = { analyst: "analyst-rafael" };

const newTicket = {
  type: "INC",
  category: "network_vpn",
  priority: "high",
  title: "VPN não conecta, erro 809",
  description: "O notebook com Windows 11 não conecta na VPN desde ontem.",
  affected: "individual",
  queue: "N2",
};

describe("R6 privacy in the tickets service", () => {
  it("lists only the tickets of the employee who asks", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets?requesterId=employee-carla");
    const { tickets } = (await response.json()) as { tickets: Array<{ requesterId: string }> };
    expect(tickets.length).toBe(6);
    expect(new Set(tickets.map((ticket) => ticket.requesterId))).toEqual(new Set(["employee-ana"]));
  });

  it("answers 404, not 403, for a ticket of another employee", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/INC-20322");
    expect(response.status).toBe(404);
  });

  it("lets an analyst read any ticket and filter by employee", async () => {
    const { send } = createTestApp();
    expect((await send(rafael, "/tickets/INC-20322")).status).toBe(200);
    const response = await send(rafael, "/tickets?requesterId=employee-carla");
    expect(((await response.json()) as { tickets: unknown[] }).tickets).toHaveLength(1);
  });

  it("filters open and resolved tickets", async () => {
    const { send } = createTestApp();
    const open = (await (await send(ana, "/tickets?status=open")).json()) as { tickets: unknown[] };
    const resolved = (await (await send(ana, "/tickets?status=resolved")).json()) as {
      tickets: unknown[];
    };
    expect([open.tickets.length, resolved.tickets.length]).toEqual([3, 3]);
  });

  it("refuses requests without the service token or without an actor", async () => {
    const { app } = createTestApp();
    expect((await app.request("/api/tickets")).status).toBe(401);
    const withoutActor = await app.request("/api/tickets", {
      headers: { authorization: `Bearer ${testToken}` },
    });
    expect(withoutActor.status).toBe(400);
  });
});

describe("ticket creation", () => {
  it("creates a ticket for the requester with the next reference", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets", {
      method: "POST",
      body: newTicket,
      idempotencyKey: "D-381",
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      ticket: { ref: "INC-20520", status: "new", requesterId: "employee-ana", priority: "high" },
    });
  });

  it("requires an idempotency key", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets", { method: "POST", body: newTicket });
    expect(response.status).toBe(400);
  });

  it("returns the same ticket when the same key is sent again", async () => {
    const { send } = createTestApp();
    const first = await send(ana, "/tickets", {
      method: "POST",
      body: newTicket,
      idempotencyKey: "D-381",
    });
    const again = await send(ana, "/tickets", {
      method: "POST",
      body: newTicket,
      idempotencyKey: "D-381",
    });
    expect(again.headers.get("idempotent-replayed")).toBe("true");
    expect(await again.json()).toEqual(await first.json());
    const open = (await (await send(ana, "/tickets?status=open")).json()) as { tickets: unknown[] };
    expect(open.tickets).toHaveLength(4);
  });

  it("rejects a key reused for a different request", async () => {
    const { send } = createTestApp();
    await send(ana, "/tickets", { method: "POST", body: newTicket, idempotencyKey: "D-381" });
    const reused = await send(ana, "/tickets", {
      method: "POST",
      body: { ...newTicket, title: "Outro problema" },
      idempotencyKey: "D-381",
    });
    expect(reused.status).toBe(422);
  });

  it("rejects an invalid body with a clear problem", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets", {
      method: "POST",
      body: { ...newTicket, category: "telephony" },
      idempotencyKey: "D-382",
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: { code: "invalid_request" } });
  });

  it("does not let an analyst open a ticket in someone's name", async () => {
    const { send } = createTestApp();
    const response = await send(rafael, "/tickets", {
      method: "POST",
      body: newTicket,
      idempotencyKey: "A-1",
    });
    expect(response.status).toBe(403);
  });
});

describe("ticket updates", () => {
  it("adds a comment to an open ticket and keeps it in the history", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/INC-20311/comments", {
      method: "POST",
      body: { body: "Agora também esquenta muito." },
      idempotencyKey: "U-1",
    });
    expect(response.status).toBe(201);
    const detail = (await (await send(ana, "/tickets/INC-20311")).json()) as {
      events: Array<{ kind: string; body: string }>;
    };
    expect(detail.events.at(-1)).toMatchObject({
      kind: "comment",
      body: "Agora também esquenta muito.",
    });
  });

  it("restarts the deadline clock when an analyst answers", async () => {
    const { send } = createTestApp();
    const response = await send(rafael, "/tickets/INC-20311/comments", {
      method: "POST",
      body: { body: "Vou acessar remotamente." },
      idempotencyKey: "U-2",
    });
    expect(await response.json()).toMatchObject({
      ticket: { lastResponseAt: "2026-12-16T13:00:00.000Z" },
    });
  });

  it("refuses to comment on a resolved ticket", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/INC-20150/comments", {
      method: "POST",
      body: { body: "Bloqueou de novo." },
      idempotencyKey: "U-3",
    });
    expect(response.status).toBe(409);
  });

  it("keeps the queue and the paused clock of an approved request when no queue is given", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/REQ-10442/transfer", {
      method: "POST",
      body: { summary: "Funcionária pediu analista." },
      idempotencyKey: "T-2",
    });
    expect(await response.json()).toMatchObject({ ticket: { status: "approved", queue: "N1" } });
  });

  it("transfers a ticket to a queue with the summary", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/INC-20298/transfer", {
      method: "POST",
      body: { queue: "N2", summary: "Funcionária pediu analista." },
      idempotencyKey: "T-1",
    });
    expect(await response.json()).toMatchObject({
      ticket: { status: "waiting_analyst", queue: "N2" },
    });
  });
});

describe("R4 reopening in the tickets service", () => {
  it("reopens a ticket resolved 4 days ago", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/INC-20150/reopen", {
      method: "POST",
      body: { reason: "Bloqueou de novo." },
      idempotencyKey: "R-1",
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      ticket: { status: "waiting_analyst", resolvedAt: null },
    });
  });

  it("refuses to reopen a ticket resolved months ago", async () => {
    const { send } = createTestApp();
    const response = await send(ana, "/tickets/INC-19410/reopen", {
      method: "POST",
      body: { reason: "De novo." },
      idempotencyKey: "R-2",
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: { code: "reopen_window_expired" } });
  });
});

describe("OpenAPI contract", () => {
  it("documents every route without requiring the service token", async () => {
    const { app } = createTestApp();
    const document = (await (await app.request("/openapi.json")).json()) as { paths: object };
    expect(Object.keys(document.paths).sort()).toEqual([
      "/api/help-center/articles",
      "/api/help-center/articles/{slug}",
      "/api/tickets",
      "/api/tickets/{ref}",
      "/api/tickets/{ref}/comments",
      "/api/tickets/{ref}/reopen",
      "/api/tickets/{ref}/transfer",
    ]);
  });
});
