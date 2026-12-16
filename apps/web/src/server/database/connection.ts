import "server-only";
import { environment } from "../env";
import { isDatabaseEmpty, seedDatabase } from "../seed/seed-database";
import { type AppDatabase, openDatabase } from "./open-database";

let shared: AppDatabase | undefined;

export function database(): AppDatabase {
  if (shared === undefined) {
    shared = openDatabase(environment().APP_DATABASE_PATH);
    if (isDatabaseEmpty(shared)) {
      seedDatabase(shared, new Date());
    }
  }
  return shared;
}
