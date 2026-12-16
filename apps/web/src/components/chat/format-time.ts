const timeZone = "America/Sao_Paulo";

const clock = new Intl.DateTimeFormat("pt-BR", { timeZone, hour: "2-digit", minute: "2-digit" });
const dayAndMonth = new Intl.DateTimeFormat("pt-BR", { timeZone, day: "2-digit", month: "short" });

export function formatClock(iso: string): string {
  return clock.format(new Date(iso));
}

export function formatDay(iso: string): string {
  const parts = dayAndMonth.formatToParts(new Date(iso));
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value.replace(".", "") ?? "";
  return `${day} ${month}`;
}

export function formatDayAndClock(iso: string): string {
  return `${formatDay(iso)}, ${formatClock(iso)}`;
}

export function formatAge(iso: string, now: Date): string {
  const days = Math.floor((now.getTime() - new Date(iso).getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) {
    return "hoje";
  }
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}

export function formatDue(iso: string, now: Date): string {
  return formatDay(iso) === formatDay(now.toISOString())
    ? formatClock(iso)
    : formatDayAndClock(iso);
}
