import { type Ticket, type TicketRef, type TicketType, ticketSchema } from "@nexo/core";
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import type { TicketsDatabase } from "../database/connection";
import { refSequences, ticketEvents, tickets } from "../database/schema";

type TicketRow = typeof tickets.$inferSelect;
type TicketEventRow = typeof ticketEvents.$inferSelect;
export type TicketEvent = Omit<TicketEventRow, "id" | "ticketRef">;
export type NewTicket = Omit<
  Ticket,
  "ref" | "status" | "assignee" | "createdAt" | "updatedAt" | "lastResponseAt" | "resolvedAt"
>;

export function createTicketRepository(database: TicketsDatabase) {
  return {
    list(filter: { requesterId: string | null; status: "open" | "resolved" | "all" }): Ticket[] {
      const conditions = [
        filter.requesterId === null ? undefined : eq(tickets.requesterId, filter.requesterId),
        filter.status === "open" ? ne(tickets.status, "resolved") : undefined,
        filter.status === "resolved" ? eq(tickets.status, "resolved") : undefined,
      ];
      return database
        .select()
        .from(tickets)
        .where(and(...conditions))
        .orderBy(desc(tickets.updatedAt))
        .all()
        .map(toTicket);
    },

    find(ref: TicketRef): Ticket | null {
      const row = database.select().from(tickets).where(eq(tickets.ref, ref)).get();
      return row ? toTicket(row) : null;
    },

    events(ref: TicketRef): TicketEvent[] {
      return database
        .select()
        .from(ticketEvents)
        .where(eq(ticketEvents.ticketRef, ref))
        .orderBy(asc(ticketEvents.createdAt), asc(ticketEvents.id))
        .all()
        .map(({ kind, author, body, createdAt }) => ({ kind, author, body, createdAt }));
    },

    create(input: NewTicket, author: string, now: Date): Ticket {
      return database.transaction((transaction) => {
        const ref = nextRef(transaction, input.type);
        transaction
          .insert(tickets)
          .values({
            ...input,
            ref,
            status: "new",
            assignee: null,
            createdAt: now,
            updatedAt: now,
            lastResponseAt: null,
            resolvedAt: null,
          })
          .run();
        transaction
          .insert(ticketEvents)
          .values({
            ticketRef: ref,
            kind: "created",
            author,
            body: input.description,
            createdAt: now,
          })
          .run();
        return toTicket(transaction.select().from(tickets).where(eq(tickets.ref, ref)).get());
      });
    },

    update(ref: TicketRef, changes: Partial<Omit<TicketRow, "ref">>, event: TicketEvent): Ticket {
      return database.transaction((transaction) => {
        transaction.update(tickets).set(changes).where(eq(tickets.ref, ref)).run();
        transaction
          .insert(ticketEvents)
          .values({ ...event, ticketRef: ref })
          .run();
        return toTicket(transaction.select().from(tickets).where(eq(tickets.ref, ref)).get());
      });
    },
  };
}

export type TicketRepository = ReturnType<typeof createTicketRepository>;

const firstRefValue: Record<TicketType, number> = { INC: 20000, REQ: 10000 };

function nextRef(transaction: Pick<TicketsDatabase, "insert">, type: TicketType): TicketRef {
  const sequence = transaction
    .insert(refSequences)
    .values({ type, nextValue: firstRefValue[type] + 1 })
    .onConflictDoUpdate({
      target: refSequences.type,
      set: { nextValue: sql`${refSequences.nextValue} + 1` },
    })
    .returning()
    .get();
  return `${type}-${String(sequence.nextValue - 1).padStart(5, "0")}`;
}

function toTicket(row: TicketRow | undefined): Ticket {
  return ticketSchema.parse(row);
}
