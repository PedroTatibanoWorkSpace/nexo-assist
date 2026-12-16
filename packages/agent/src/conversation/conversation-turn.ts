export type ConversationTurn = {
  role: "employee" | "agent" | "analyst";
  text: string;
};
