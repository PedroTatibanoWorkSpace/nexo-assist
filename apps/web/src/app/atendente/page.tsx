import type { Metadata } from "next";
import { requireAnalyst } from "@/server/auth/access";

export const metadata: Metadata = { title: "Conversas" };

export default async function AnalystConsolePage() {
  const analyst = await requireAnalyst();
  return <main className="p-8 text-ink">{analyst.name}</main>;
}
