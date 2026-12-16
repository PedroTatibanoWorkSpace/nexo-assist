import "server-only";
import { redirect } from "next/navigation";
import { currentUser, type SessionUser } from "./session";

export type Employee = SessionUser & { role: "employee" };
export type Analyst = SessionUser & { role: "analyst" };

export async function requireEmployee(): Promise<Employee> {
  const user = await currentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "employee") {
    redirect("/atendente");
  }
  return { ...user, role: user.role };
}

export async function requireAnalyst(): Promise<Analyst> {
  const user = await currentUser();
  if (!user) {
    redirect("/login");
  }
  if (user.role !== "analyst") {
    redirect("/");
  }
  return { ...user, role: user.role };
}

export function homeFor(user: Pick<SessionUser, "role">): "/" | "/atendente" {
  return user.role === "analyst" ? "/atendente" : "/";
}
