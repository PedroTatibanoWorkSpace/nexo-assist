import { z } from "zod";

export const prioritySchema = z.enum(["critical", "high", "medium", "low"]);
export type Priority = z.infer<typeof prioritySchema>;

export const priorityLabels: Record<Priority, string> = {
  critical: "Crítica",
  high: "Alta",
  medium: "Média",
  low: "Baixa",
};
