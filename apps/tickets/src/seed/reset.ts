import pino from "pino";
import { openDatabase } from "../database/connection";
import { seedDatabase } from "./seed-database";

const path = process.env.TICKETS_DATABASE_PATH ?? "data/tickets.db";
seedDatabase(openDatabase(path), new Date());
pino({ name: "tickets" }).info({ event: "database_reset", path });
