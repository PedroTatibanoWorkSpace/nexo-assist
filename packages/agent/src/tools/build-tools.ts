import type { ToolsInput } from "@mastra/core/agent";
import type { ToolName } from "@nexo/core";
import { askOptionsTool } from "./ask-options";
import { computeDeadlineTool } from "./compute-deadline";
import { declineRequestTool } from "./decline-request";
import { findDuplicatesTool } from "./find-duplicates";
import { getMyTicketTool } from "./get-my-ticket";
import { listMyTicketsTool } from "./list-my-tickets";
import { proposeTicketDraftTool } from "./propose-ticket-draft";
import { proposeTicketUpdateTool } from "./propose-ticket-update";
import { requestHandoffTool } from "./request-handoff";
import { searchHelpCenterTool } from "./search-help-center";
import type { ToolContext } from "./tool-context";

const toolFactories = {
  searchHelpCenter: searchHelpCenterTool,
  listMyTickets: listMyTicketsTool,
  getMyTicket: getMyTicketTool,
  computeDeadline: computeDeadlineTool,
  findDuplicates: findDuplicatesTool,
  proposeTicketDraft: proposeTicketDraftTool,
  proposeTicketUpdate: proposeTicketUpdateTool,
  askOptions: askOptionsTool,
  declineRequest: declineRequestTool,
  requestHandoff: requestHandoffTool,
} satisfies Record<ToolName, (context: ToolContext) => unknown>;

export function buildTools(allowed: readonly ToolName[], context: ToolContext): ToolsInput {
  return Object.fromEntries(allowed.map((name) => [name, toolFactories[name](context)]));
}
