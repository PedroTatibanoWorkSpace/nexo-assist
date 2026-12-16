import { LogOut, MessagesSquare } from "lucide-react";
import { signOut } from "@/app/login/actions";
import { NexoMark } from "../brand/nexo-logo";
import { PersonAvatar } from "./person-avatar";

export function ConsoleRail({
  analystName,
  waitingCount,
}: {
  analystName: string;
  waitingCount: number;
}) {
  return (
    <nav
      aria-label="Console"
      className="flex w-[62px] shrink-0 flex-col items-center gap-4 bg-surface py-5"
    >
      <NexoMark className="size-7 text-primary" />
      <span
        className="relative grid size-10 place-items-center rounded-xl bg-white text-ink shadow-xs"
        aria-current="page"
      >
        <MessagesSquare className="size-5" aria-label="Conversas" />
        {waitingCount > 0 ? (
          <span className="absolute -top-1.5 -right-1.5 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-white">
            {waitingCount}
          </span>
        ) : null}
      </span>
      <div className="mt-auto flex flex-col items-center gap-3">
        <form action={signOut}>
          <button
            type="submit"
            aria-label="Sair"
            className="grid size-9 place-items-center rounded-lg text-subtle hover:bg-white"
          >
            <LogOut className="size-4" />
          </button>
        </form>
        <span title={analystName}>
          <PersonAvatar name={analystName} size="sm" isOnline />
        </span>
      </div>
    </nav>
  );
}
