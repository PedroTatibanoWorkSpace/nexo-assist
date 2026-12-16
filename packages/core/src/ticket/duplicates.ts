import { differenceInMilliseconds } from "date-fns";
import { policy } from "../policy.config";
import { isTicketOpen, type Ticket, type TicketCategory, type TicketRef } from "./ticket";

const dayInMilliseconds = 24 * 60 * 60 * 1000;

export type DuplicateCandidates = {
  open: Ticket[];
  reopenable: Ticket[];
};

export function canReopen(ticket: Pick<Ticket, "status" | "resolvedAt">, now: Date): boolean {
  if (ticket.status !== "resolved" || ticket.resolvedAt === null) {
    return false;
  }
  return (
    differenceInMilliseconds(now, ticket.resolvedAt) <= policy.reopenWindowDays * dayInMilliseconds
  );
}

export function findDuplicateCandidates(
  tickets: Ticket[],
  category: TicketCategory | null,
  now: Date,
): DuplicateCandidates {
  const sameCategory = tickets.filter(
    (ticket) => category === null || ticket.category === category,
  );
  return {
    open: sameCategory.filter(isTicketOpen),
    reopenable: sameCategory.filter((ticket) => canReopen(ticket, now)),
  };
}

export type NewTicketClearance =
  { isCleared: true } | { isCleared: false; unreviewed: Ticket[]; reason: string };

export function clearNewTicket(
  candidates: DuplicateCandidates,
  reviewedAsDifferent: readonly TicketRef[],
): NewTicketClearance {
  const unreviewed = [...candidates.open, ...candidates.reopenable].filter(
    (ticket) => !reviewedAsDifferent.includes(ticket.ref),
  );
  if (unreviewed.length === 0) {
    return { isCleared: true };
  }
  const refs = unreviewed.map((ticket) => ticket.ref).join(", ");
  return {
    isCleared: false,
    unreviewed,
    reason: `Há chamados da mesma categoria que podem ser o mesmo problema: ${refs}. Atualize ou reabra um deles, ou confirme que é outro problema.`,
  };
}
