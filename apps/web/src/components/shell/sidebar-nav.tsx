"use client";

import { MessageSquare, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "../ui/class-names";

const links = [
  { href: "/", label: "Atendimento", icon: MessageSquare },
  { href: "/perfil", label: "Meu perfil", icon: UserRound },
] as const;

export function SidebarNav({ isCompact = false }: { isCompact?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Principal" className={isCompact ? "flex gap-1" : "space-y-1"}>
      {links.map(({ href, label, icon: Icon }) => {
        const isActive = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex h-[34px] items-center gap-2.5 rounded-lg px-2.5 text-sm font-medium",
              isActive ? "bg-primary-soft text-primary" : "text-body hover:bg-surface",
            )}
          >
            <Icon className="size-[18px]" strokeWidth={1.75} />
            <span className={isCompact ? "sr-only" : undefined}>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
