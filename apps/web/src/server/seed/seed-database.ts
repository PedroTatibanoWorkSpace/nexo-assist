import type { AppDatabase } from "../database/open-database";
import {
  conversationEvents,
  conversations,
  decisionTraces,
  drafts,
  messages,
  sessions,
  users,
} from "../database/schema";
import { seedPeople } from "./people";
import { seedConversationsInto } from "./seed-conversations";

export function seedDatabase(database: AppDatabase, now: Date): void {
  database.transaction((transaction) => {
    transaction.delete(decisionTraces).run();
    transaction.delete(drafts).run();
    transaction.delete(messages).run();
    transaction.delete(conversationEvents).run();
    transaction.delete(conversations).run();
    transaction.delete(sessions).run();
    transaction.delete(users).run();
    transaction
      .insert(users)
      .values(
        seedPeople.map(({ passwordAgeMs, ...person }) => ({
          ...person,
          passwordChangedAt: new Date(now.getTime() - passwordAgeMs),
        })),
      )
      .run();
    seedConversationsInto(transaction, now);
  });
}

export function isDatabaseEmpty(database: AppDatabase): boolean {
  return database.select({ id: users.id }).from(users).limit(1).all().length === 0;
}
