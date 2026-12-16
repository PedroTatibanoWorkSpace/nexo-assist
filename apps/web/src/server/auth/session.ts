import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { cookies } from "next/headers";
import { cache } from "react";
import { database } from "../database/connection";
import { sessions, users } from "../database/schema";
import { environment } from "../env";
import { sessionCookieName } from "./session-cookie";
import { signSessionToken, verifySessionToken } from "./session-token";

const hour = 60 * 60 * 1000;
const browserSessionMs = 12 * hour;
const rememberedSessionMs = 30 * 24 * hour;

export type SessionUser = typeof users.$inferSelect;

export async function startSession(userId: string, remember: boolean): Promise<void> {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + (remember ? rememberedSessionMs : browserSessionMs));
  const sessionId = randomUUID();
  database().insert(sessions).values({ id: sessionId, userId, createdAt: now, expiresAt }).run();
  const token = await signSessionToken(
    { sid: sessionId, sub: userId },
    expiresAt,
    environment().SESSION_SECRET,
  );
  (await cookies()).set(sessionCookieName, token, {
    httpOnly: true,
    secure: environment().NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    ...(remember ? { expires: expiresAt } : {}),
  });
}

export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(sessionCookieName)?.value;
  if (!token) {
    return null;
  }
  const claims = await verifySessionToken(token, environment().SESSION_SECRET);
  if (!claims) {
    return null;
  }
  const row = database()
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.id, claims.sid),
        eq(sessions.userId, claims.sub),
        gt(sessions.expiresAt, new Date()),
      ),
    )
    .get();
  return row?.user ?? null;
});

export async function endSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(sessionCookieName)?.value;
  const claims = token ? await verifySessionToken(token, environment().SESSION_SECRET) : null;
  if (claims) {
    database().delete(sessions).where(eq(sessions.id, claims.sid)).run();
  }
  cookieStore.delete(sessionCookieName);
}
