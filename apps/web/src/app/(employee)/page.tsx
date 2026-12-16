import type { Metadata } from "next";
import { ChatScreen } from "@/components/chat/chat-screen";
import { requireEmployee } from "@/server/auth/access";
import { loadEmployeeChat } from "@/server/conversations/load-employee-chat";
import { database } from "@/server/database/connection";

export const metadata: Metadata = { title: "Atendimento" };

export default async function ChatPage() {
  const employee = await requireEmployee();
  const chat = loadEmployeeChat(database(), employee.id);
  return <ChatScreen initial={chat} now={new Date().toISOString()} />;
}
