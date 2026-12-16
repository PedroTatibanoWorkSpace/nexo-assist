import { type Playbook, triageOutput } from "@nexo/agent";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { conversations, messages } from "../database/schema";
import { cancelDraft, confirmDraft } from "../drafts/decide-draft";
import { editDraft } from "../drafts/edit-draft";
import { startChatHarness } from "../testing/chat-harness";

const harnesses: Array<{ close: () => Promise<void> }> = [];
afterEach(async () => {
  await Promise.all(harnesses.splice(0).map((harness) => harness.close()));
});

async function harness(playbook: Playbook, legacy: Parameters<typeof startChatHarness>[1] = {}) {
  const started = await startChatHarness(playbook, legacy);
  harnesses.push(started);
  return started;
}

const draftPlaybook: Playbook = () => ({
  triage: triageOutput({
    intent: "new_ticket",
    category: "network_vpn",
    type: "INC",
    affected: "individual",
  }),
  steps: [
    {
      toolCalls: [
        {
          tool: "proposeTicketDraft",
          input: {
            title: "VPN não conecta, erro 809",
            description: "O notebook com Windows 11 não conecta na VPN e mostra o erro 809.",
            type: "INC",
            category: "network_vpn",
            affected: "individual",
            blocksWork: true,
            hasWorkaround: false,
            sameDayCommitment: null,
            differentFrom: [],
          },
        },
      ],
    },
    { text: "Confira antes de eu criar." },
  ],
});

const modelMustNotRun: Playbook = () => {
  throw new Error("The model should not be called");
};

describe("R2 confirming a draft", () => {
  it("creates the ticket once, even when the employee confirms twice", async () => {
    const chat = await harness(draftPlaybook);
    const ana = chat.employee("employee-ana");
    await chat.send(ana, "Só eu, e não consigo trabalhar.");
    const first = await confirmDraft(ana, "D-1", chat.dependencies);
    const second = await confirmDraft(ana, "D-1", chat.dependencies);
    expect(first).toMatchObject({
      status: "confirmed",
      ticketRef: "INC-20520",
      event: { detail: "Chamado INC-20520 criado" },
    });
    expect(second).toEqual({ status: "confirmed", ticketRef: "INC-20520", event: null });
    const created = chat.server.database.query.tickets.findMany().sync();
    expect(created.filter((ticket) => ticket.title === "VPN não conecta, erro 809")).toHaveLength(
      1,
    );
  });

  it("keeps the draft pending when the ticket service is down", async () => {
    const chat = await harness(draftPlaybook);
    const ana = chat.employee("employee-ana");
    await chat.send(ana, "Só eu.");
    const broken = await harness(modelMustNotRun, { failureRate: 1 });
    const decision = await confirmDraft(ana, "D-1", {
      ...chat.dependencies,
      tickets: broken.dependencies.tickets,
    });
    expect(decision).toMatchObject({
      status: "unavailable",
      message: expect.stringContaining("rascunho ficou salvo"),
    });
    expect(await confirmDraft(ana, "D-1", chat.dependencies)).toMatchObject({
      status: "confirmed",
    });
  });

  it("freezes edits after a confirmation attempt, so the retry keeps the same idempotent body", async () => {
    const chat = await harness(draftPlaybook);
    const ana = chat.employee("employee-ana");
    await chat.send(ana, "Só eu.");
    const broken = await harness(modelMustNotRun, { failureRate: 1 });
    await confirmDraft(ana, "D-1", { ...chat.dependencies, tickets: broken.dependencies.tickets });
    const edit = { title: "Outro título", description: "Outra descrição bem longa." };
    expect(editDraft(ana, "D-1", edit, chat.database)).toBe("not_editable");
    expect(await confirmDraft(ana, "D-1", chat.dependencies)).toMatchObject({
      status: "confirmed",
    });
  });

  it("does not confirm a cancelled draft", async () => {
    const chat = await harness(draftPlaybook);
    const ana = chat.employee("employee-ana");
    await chat.send(ana, "Só eu.");
    expect(cancelDraft(ana, "D-1", chat.dependencies)).toMatchObject({ status: "cancelled" });
    expect(await confirmDraft(ana, "D-1", chat.dependencies)).toMatchObject({ status: "rejected" });
  });
});

describe("one pending ticket draft per conversation", () => {
  it("cancels the older draft when the agent proposes a new one", async () => {
    const chat = await harness(draftPlaybook);
    const ana = chat.employee("employee-ana");
    await chat.send(ana, "Só eu.");
    await chat.send(ana, "E tenho reunião às 14h.");
    expect(await confirmDraft(ana, "D-1", chat.dependencies)).toMatchObject({ status: "rejected" });
    expect(await confirmDraft(ana, "D-2", chat.dependencies)).toMatchObject({
      status: "confirmed",
    });
  });
});

describe("R6 privacy in the web app", () => {
  it("does not let another employee see or confirm Ana's draft", async () => {
    const chat = await harness(draftPlaybook);
    await chat.send(chat.employee("employee-ana"), "Só eu.");
    const carla = chat.employee("employee-carla");
    expect(await confirmDraft(carla, "D-1", chat.dependencies)).toEqual({ status: "not_found" });
    expect(cancelDraft(carla, "D-1", chat.dependencies)).toEqual({ status: "not_found" });
  });
});

describe("turn gates in the web app", () => {
  it("keeps the agent silent while an analyst has the conversation", async () => {
    const chat = await harness(modelMustNotRun);
    const ana = chat.employee("employee-ana");
    const events = await chat.send(ana, "Oi");
    const conversationId = events.find((event) => event.type === "done")?.conversation.id ?? "";
    chat.database
      .update(conversations)
      .set({ status: "with_analyst" })
      .where(eq(conversations.id, conversationId))
      .run();
    const held = await chat.send(ana, "Posso sim, está ligado.");
    expect(held.map((event) => event.type)).toEqual(["accepted", "done"]);
    expect(held.at(-1)).toMatchObject({
      type: "done",
      message: null,
      conversation: { status: "with_analyst" },
    });
  });

  it("R9 hands the 31st message to an analyst without calling the model", async () => {
    const chat = await harness(modelMustNotRun);
    const ana = chat.employee("employee-ana");
    const conversation = chat.dependencies.database
      .insert(conversations)
      .values({
        id: "c-1",
        employeeId: ana.id,
        status: "agent",
        messageCount: 30,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning()
      .get();
    const events = await chat.send(ana, "Mais uma pergunta");
    expect(events.at(-1)).toMatchObject({
      type: "done",
      conversation: { id: conversation.id, status: "waiting_analyst" },
      message: { trace: { decision: { finalAction: "handed_off", rules: [{ rule: "R9" }] } } },
    });
  });

  it("stops calling the model once the daily budget is spent", async () => {
    const chat = await harness(modelMustNotRun);
    const events = await chat.send(chat.employee("employee-ana"), "Oi", { dailyBudgetUsd: 0 });
    expect(events.at(-1)).toMatchObject({
      type: "done",
      conversation: { status: "waiting_analyst" },
      message: { content: expect.stringContaining("limite de uso") },
    });
  });

  it("rejects an empty message without storing it", async () => {
    const chat = await harness(modelMustNotRun);
    const before = chat.database.select().from(messages).all().length;
    const events = await chat.send(chat.employee("employee-ana"), "   ");
    expect(events).toEqual([{ type: "rejected", reason: "Escreva o que está acontecendo." }]);
    expect(chat.database.select().from(messages).all()).toHaveLength(before);
  });
});

describe("handoff from the agent", () => {
  it("moves the conversation to the analyst queue with a summary", async () => {
    const chat = await harness(() => ({
      triage: triageOutput({
        intent: "talk_to_human",
        category: "hardware",
        conversationSummary: "Notebook lento há 6 dias, INC-20311 vencido.",
      }),
      steps: [],
    }));
    const events = await chat.send(chat.employee("employee-ana"), "Quero falar com um analista");
    const done = events.at(-1);
    expect(done).toMatchObject({ type: "done", conversation: { status: "waiting_analyst" } });
    const stored = chat.database
      .select()
      .from(conversations)
      .where(eq(conversations.employeeId, "employee-ana"))
      .get();
    expect(stored).toMatchObject({
      handoffReason: "employee_request",
      handoffQueue: "N2",
      handoffSummary: "Notebook lento há 6 dias, INC-20311 vencido.",
    });
  });
});
