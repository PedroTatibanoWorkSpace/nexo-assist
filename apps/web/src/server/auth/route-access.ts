import "server-only";
import { currentUser, type SessionUser } from "./session";

export async function employeeFromSession(): Promise<SessionUser | null> {
  const user = await currentUser();
  return user?.role === "employee" ? user : null;
}

export async function analystFromSession(): Promise<SessionUser | null> {
  const user = await currentUser();
  return user?.role === "analyst" ? user : null;
}

export function unauthorized(): Response {
  return Response.json({ error: "Entre de novo para continuar." }, { status: 401 });
}
