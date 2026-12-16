"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function LiveRefresh({ source }: { source: "/api/console/events" }) {
  const router = useRouter();
  useEffect(() => {
    const events = new EventSource(source);
    events.onmessage = () => router.refresh();
    events.onopen = () => router.refresh();
    return () => events.close();
  }, [router, source]);
  return null;
}
