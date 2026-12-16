import type { AppDatabase } from "../database/open-database";
import { sessions, users } from "../database/schema";
import { seedPeople } from "./people";

export function seedDatabase(database: AppDatabase, now: Date): void {
  database.transaction((transaction) => {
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
  });
}

export function isDatabaseEmpty(database: AppDatabase): boolean {
  return database.select({ id: users.id }).from(users).limit(1).all().length === 0;
}
