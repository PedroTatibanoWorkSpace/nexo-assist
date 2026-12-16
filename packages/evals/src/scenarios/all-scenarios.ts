import type { Scenario } from "../scenario";
import { conversationScenarios } from "./conversation-scenarios";
import { handoffScenarios } from "./handoff-scenarios";
import { statusScenarios } from "./status-scenarios";
import { ticketScenarios } from "./ticket-scenarios";

export const scenarios: Scenario[] = [
  ...ticketScenarios,
  ...statusScenarios,
  ...handoffScenarios,
  ...conversationScenarios,
];
