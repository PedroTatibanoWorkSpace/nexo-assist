import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export function PageHeader({ title, aside }: { title: string; aside?: ReactNode }) {
  return (
    <header className="flex h-[66px] shrink-0 items-center justify-between gap-3 border-b border-line px-4 md:px-8">
      <nav aria-label="Trilha" className="flex items-center gap-2 text-sm">
        <span className="hidden text-subtle sm:inline">Service desk de TI</span>
        <ChevronRight className="hidden size-4 text-muted sm:inline" />
        <span className="font-semibold text-ink">{title}</span>
      </nav>
      {aside}
    </header>
  );
}
