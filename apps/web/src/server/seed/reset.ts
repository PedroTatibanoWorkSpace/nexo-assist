import { openDatabase } from "../database/open-database";
import { seedDatabase } from "./seed-database";

const path = process.env.APP_DATABASE_PATH ?? "data/app.db";
seedDatabase(openDatabase(path), new Date());
