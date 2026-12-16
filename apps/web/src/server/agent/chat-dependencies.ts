import "server-only";
import type { ChatDependencies } from "../conversations/handle-employee-message";
import { database } from "../database/connection";
import { environment } from "../env";
import { agentModel, ticketsClient } from "./agent-runtime";

export function chatDependencies(): ChatDependencies {
  return {
    database: database(),
    model: agentModel(),
    tickets: ticketsClient(),
    dailyBudgetUsd: environment().DAILY_BUDGET_USD,
    now: () => new Date(),
  };
}
