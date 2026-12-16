import type { Ticket } from "../ticket/ticket";

export type Viewer =
  { role: "employee"; employeeId: string } | { role: "analyst"; analystId: string };

export function canViewTicket(viewer: Viewer, ticket: Pick<Ticket, "requesterId">): boolean {
  return viewer.role === "analyst" || ticket.requesterId === viewer.employeeId;
}
