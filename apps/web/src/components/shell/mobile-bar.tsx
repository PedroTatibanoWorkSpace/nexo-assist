import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { NexoMark } from "../brand/nexo-logo";
import { SidebarNav } from "./sidebar-nav";

export function MobileBar() {
  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-white px-4 md:hidden">
      <NexoMark className="text-primary" />
      <SidebarNav isCompact />
      <form action={signOut} className="ml-auto">
        <button
          type="submit"
          aria-label="Sair"
          className="grid size-9 place-items-center rounded-lg text-subtle hover:bg-surface"
        >
          <LogOut className="size-[18px]" strokeWidth={1.75} />
        </button>
      </form>
    </div>
  );
}
