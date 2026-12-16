import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <header className="flex h-[66px] shrink-0 items-center justify-between border-b border-line px-8">
      <nav aria-label="Trilha" className="flex items-center gap-2 text-sm">
        <span className="text-subtle">Service desk de TI</span>
        <ChevronRight className="size-4 text-muted" />
        <span className="font-semibold text-ink">{title}</span>
      </nav>
      {aside}
    </header>
  );
}
