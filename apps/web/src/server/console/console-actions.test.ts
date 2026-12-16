import { triageOutput } from "@nexo/agent";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { conversations, messages } from "../database/schema";
import { startChatHarness } from "../testing/chat-harness";
import { applyConsoleAction, sendAnalystMessage } from "./console-actions";

const harnesses: Array<{ close: () => Promise<void> }> = [];
afterEach(async () => {
  await Promise.all(harnesses.splice(0).map((harness) => harness.close()));
});

async function transferredConversation() {
  const chat = await startChatHarness(() => ({
    triage: triageOutput({ intent: "talk_to_human", category: "hardware" }),
    steps: [],
  }));
  harnesses.push(chat);
  await chat.send(chat.employee("employee-ana"), "Quero falar com um analista");
  const conversation = chat.database
    .select()
    .from(conversations)
    .where(eq(conversations.employeeId, "employee-ana"))
    .get();
  return { chat, conversationId: conversation?.id ?? "", now: new Date() };
}

describe("analyst console", () => {
  it("assumes a transferred conversation with the agent paused", async () => {
    const { chat, conversationId, now } = await transferredConversation();
    const rafael = chat.employee("analyst-rafael");
    expect(applyConsoleAction(rafael, conversationId, "assume", chat.database, now)).toEqual({
      status: "done",
    });
    const stored = chat.database
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .get();
    expect(stored).toMatchObject({ status: "with_analyst", assigneeId: "analyst-rafael" });
  });

  it("lets only the analyst who assumed reply and close", async () => {
    const { chat, conversationId, now } = await transferredConversation();
    const rafael = chat.employee("analyst-rafael");
    const marina = chat.employee("analyst-marina");
    expect(sendAnalystMessage(rafael, conversationId, "Oi", chat.database, now)).toMatchObject({
      status: "rejected",
    });
    applyConsoleAction(rafael, conversationId, "assume", chat.database, now);
    expect(sendAnalystMessage(marina, conversationId, "Oi", chat.database, now)).toMatchObject({
      status: "rejected",
    });
    expect(sendAnalystMessage(rafael, conversationId, "Oi, Ana", chat.database, now)).toEqual({
      status: "done",
    });
    expect(applyConsoleAction(marina, conversationId, "close", chat.database, now)).toMatchObject({
      status: "rejected",
    });
    expect(applyConsoleAction(rafael, conversationId, "close", chat.database, now)).toEqual({
      status: "done",
    });
    const analystMessages = chat.database
      .select()
      .from(messages)
      .where(eq(messages.role, "analyst"))
      .all();
    expect(analystMessages.map((message) => message.content)).toEqual(["Oi, Ana"]);
  });

  it("does not let a colleague return or close a conversation someone else assumed", async () => {
    const { chat, conversationId, now } = await transferredConversation();
    applyConsoleAction(
      chat.employee("analyst-rafael"),
      conversationId,
      "assume",
      chat.database,
      now,
    );
    const marina = chat.employee("analyst-marina");
    expect(applyConsoleAction(marina, conversationId, "return", chat.database, now)).toMatchObject({
      status: "rejected",
    });
    expect(applyConsoleAction(marina, conversationId, "close", chat.database, now)).toMatchObject({
      status: "rejected",
    });
  });

  it("returns a conversation to the agent with a fresh message counter", async () => {
    const { chat, conversationId, now } = await transferredConversation();
    const rafael = chat.employee("analyst-rafael");
    expect(applyConsoleAction(rafael, conversationId, "return", chat.database, now)).toEqual({
      status: "done",
    });
    const stored = chat.database
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .get();
    expect(stored).toMatchObject({ status: "agent", assigneeId: null, messageCount: 0 });
  });

  it("refuses an action the conversation state does not allow", async () => {
    const { chat, conversationId, now } = await transferredConversation();
    const rafael = chat.employee("analyst-rafael");
    expect(applyConsoleAction(rafael, conversationId, "close", chat.database, now)).toMatchObject({
      status: "rejected",
    });
  });
});
