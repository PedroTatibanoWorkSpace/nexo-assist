import type { Viewer } from "@nexo/core";
import type { ToolContext } from "./tool-context";

export function viewerOf(context: ToolContext): Viewer {
  return { role: "employee", employeeId: context.requester.id };
}
