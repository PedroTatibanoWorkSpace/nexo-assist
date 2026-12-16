import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { NexoLogo } from "../brand/nexo-logo";
import { initialsOf } from "./initials";
import { SidebarNav } from "./sidebar-nav";

export function EmployeeSidebar({ name, email }: { name: string; email: string }) {
  return (
    <aside className="hidden w-[220px] shrink-0 flex-col border-r border-line bg-white px-3 pt-6 pb-4 md:flex">
      <NexoLogo className="mb-7 px-2.5 text-[17px]" />
      <SidebarNav />
      <div className="mt-auto space-y-3 border-t border-line pt-4">
        <div className="flex items-center gap-2.5 px-1.5">
          <span className="grid size-8 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary">
            {initialsOf(name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-ink">{name}</span>
            <span className="block truncate text-xs text-muted">{email}</span>
          </span>
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm text-body hover:bg-surface"
          >
            <LogOut className="size-[18px]" strokeWidth={1.75} />
            Sair
          </button>
        </form>
      </div>
    </aside>
  );
}
