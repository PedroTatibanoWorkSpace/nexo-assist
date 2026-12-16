import type { TicketsDatabase } from "../database/connection";
import { articles, idempotencyKeys, refSequences, ticketEvents, tickets } from "../database/schema";
import { helpArticles } from "./help-articles";
import { seedTickets } from "./seed-tickets";

export function seedDatabase(database: TicketsDatabase, now: Date): void {
  const ago = (ageMs: number) => new Date(now.getTime() - ageMs);
  database.transaction((transaction) => {
    transaction.delete(ticketEvents).run();
    transaction.delete(tickets).run();
    transaction.delete(refSequences).run();
    transaction.delete(idempotencyKeys).run();
    transaction.delete(articles).run();

    transaction
      .insert(articles)
      .values(
        helpArticles.map((article) => ({ ...article, updatedAt: ago(30 * 24 * 60 * 60 * 1000) })),
      )
      .run();

    for (const { ageMs, lastResponseAgeMs, resolvedAgeMs, ...ticket } of seedTickets) {
      const lastResponseAt = lastResponseAgeMs === null ? null : ago(lastResponseAgeMs);
      const resolvedAt = resolvedAgeMs === null ? null : ago(resolvedAgeMs);
      transaction
        .insert(tickets)
        .values({
          ...ticket,
          createdAt: ago(ageMs),
          updatedAt: resolvedAt ?? lastResponseAt ?? ago(ageMs),
          lastResponseAt,
          resolvedAt,
        })
        .run();
      transaction
        .insert(ticketEvents)
        .values({
          ticketRef: ticket.ref,
          kind: "created",
          author: "requester",
          body: ticket.description,
          createdAt: ago(ageMs),
        })
        .run();
      if (lastResponseAt) {
        transaction
          .insert(ticketEvents)
          .values({
            ticketRef: ticket.ref,
            kind: resolvedAt ? "status_changed" : "comment",
            author: "analyst",
            body: resolvedAt ? "Chamado resolvido." : "Estamos verificando.",
            createdAt: lastResponseAt,
          })
          .run();
      }
    }

    transaction
      .insert(refSequences)
      .values([
        { type: "INC", nextValue: 20520 },
        { type: "REQ", nextValue: 10451 },
      ])
      .run();
  });
}

export function isDatabaseEmpty(database: TicketsDatabase): boolean {
  return database.select({ ref: tickets.ref }).from(tickets).limit(1).all().length === 0;
}
