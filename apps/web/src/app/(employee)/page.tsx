import type { Metadata } from "next";
import { PageHeader } from "@/components/shell/page-header";

export const metadata: Metadata = { title: "Atendimento" };

export default function ChatPage() {
  return (
    <>
      <PageHeader title="Atendimento" />
      <main className="flex-1" />
    </>
  );
}
