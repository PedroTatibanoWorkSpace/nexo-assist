import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ConsoleRail } from "@/components/console/console-rail";
import { ConversationList } from "@/components/console/conversation-list";
import { ConversationPane } from "@/components/console/conversation-pane";
import { LiveRefresh } from "@/components/console/live-refresh";
import { TicketsPanel } from "@/components/console/tickets-panel";
import { ticketsClient } from "@/server/agent/agent-runtime";
import { requireAnalyst } from "@/server/auth/access";
import { loadConsoleDetail, loadConsoleList } from "@/server/console/load-console";
import { createConversationRepository } from "@/server/conversations/conversation-repository";
import { database } from "@/server/database/connection";

export const metadata: Metadata = { title: "Conversas" };

export default async function AnalystConsolePage({ searchParams }: PageProps<"/atendente">) {
  const analyst = await requireAnalyst();
  const { conversa } = await searchParams;
  const now = new Date();
  const items = loadConsoleList(database(), analyst, now);
  const selectedId =
    (typeof conversa === "string" && items.some((item) => item.id === conversa)
      ? conversa
      : null) ??
    items.find((item) => item.isForMe)?.id ??
    items[0]?.id ??
    null;
  if (selectedId !== null && selectedId !== conversa) {
    redirect(`/atendente?conversa=${selectedId}`);
  }
  const conversation = selectedId
    ? createConversationRepository(database()).find(selectedId)
    : null;
  const detail = conversation
    ? await loadConsoleDetail(database(), ticketsClient(), analyst, conversation)
    : null;

  return (
    <div className="flex h-dvh overflow-hidden">
      <LiveRefresh source="/api/console/events" />
      <ConsoleRail
        analystName={analyst.name}
        waitingCount={items.filter((item) => item.isForMe).length}
      />
      <ConversationList items={items} selectedId={selectedId} now={now.toISOString()} />
      {detail ? (
        <>
          <ConversationPane detail={detail} />
          <TicketsPanel detail={detail} />
        </>
      ) : (
        <p className="grid flex-1 place-items-center bg-canvas text-muted">
          Nenhuma conversa ainda.
        </p>
      )}
    </div>
  );
}
