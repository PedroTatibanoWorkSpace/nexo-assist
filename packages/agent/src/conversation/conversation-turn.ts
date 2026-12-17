export type ConversationTurn = {
  role: "employee" | "agent" | "analyst" | "event";
  text: string;
};
