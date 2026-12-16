import { cn } from "../ui/class-names";

export function NexoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={cn("size-6", className)}>
      <path d="M3 21V3h4.2l9.6 11.6V3H21v18h-4.2L7.2 9.4V21Z" fill="currentColor" />
    </svg>
  );
}

export function NexoLogo({
  className,
  tone = "dark",
}: {
  className?: string;
  tone?: "dark" | "light";
}) {
  return (
    <span
      className={cn("inline-flex items-center gap-2.5 font-semibold tracking-tight", className)}
    >
      <NexoMark className={tone === "light" ? "text-white" : "text-primary"} />
      <span className={tone === "light" ? "text-white" : "text-ink"}>Nexo Assist</span>
    </span>
  );
}
