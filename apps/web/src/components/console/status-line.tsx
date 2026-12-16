import type { StatusTone } from "@/server/console/console-views";
import { cn } from "../ui/class-names";

const tones: Record<StatusTone, { text: string; dot: string }> = {
  danger: { text: "text-danger", dot: "bg-danger" },
  warning: { text: "text-warning-text", dot: "bg-warning" },
  success: { text: "text-success-text", dot: "bg-success" },
  primary: { text: "text-primary", dot: "bg-primary" },
  muted: { text: "text-muted", dot: "bg-[#b3b8bf]" },
};

export function StatusLine({ tone, text }: { tone: StatusTone; text: string }) {
  return (
    <span className={cn("flex items-center gap-1.5 text-[12px]", tones[tone].text)}>
      <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", tones[tone].dot)} />
      {text}
    </span>
  );
}
