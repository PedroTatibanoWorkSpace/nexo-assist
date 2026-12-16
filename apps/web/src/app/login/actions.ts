"use server";

import { timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { homeFor } from "@/server/auth/access";
import { endSession, startSession } from "@/server/auth/session";
import { database } from "@/server/database/connection";
import { users } from "@/server/database/schema";
import { environment } from "@/server/env";
import { clientAddress, consumeRateLimit, rateLimits } from "@/server/rate-limit/rate-limiter";

export type SignInState = { error: string | null; email: string };

const credentialsSchema = z.object({
  email: z.email("Informe um e-mail válido.").transform((email) => email.trim().toLowerCase()),
  password: z.string().min(1, "Informe a senha."),
  remember: z.boolean(),
  accessCode: z.string(),
});

export async function signIn(_previous: SignInState, form: FormData): Promise<SignInState> {
  const submitted = String(form.get("email") ?? "");
  const address = clientAddress(await headers());
  if (
    !consumeRateLimit(database(), `sign-in:${address}`, rateLimits.signInPerAddress, new Date())
      .isAllowed
  ) {
    return { error: "Muitas tentativas. Espere um minuto e tente de novo.", email: submitted };
  }
  const credentials = credentialsSchema.safeParse({
    email: submitted,
    password: form.get("password") ?? "",
    remember: form.get("remember") === "on",
    accessCode: form.get("accessCode") ?? "",
  });
  if (!credentials.success) {
    return { error: credentials.error.issues[0]?.message ?? "Confira os dados.", email: submitted };
  }
  if (!isAccessCodeValid(credentials.data.accessCode)) {
    return { error: "Código de acesso inválido.", email: submitted };
  }
  const user = database().select().from(users).where(eq(users.email, credentials.data.email)).get();
  if (!user) {
    return {
      error: "Não encontramos esse e-mail. Use um dos usuários de exemplo.",
      email: submitted,
    };
  }
  await startSession(user.id, credentials.data.remember);
  redirect(homeFor(user));
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}

function isAccessCodeValid(received: string): boolean {
  const expected = environment().DEMO_ACCESS_CODE;
  if (expected === "") {
    return true;
  }
  const expectedBytes = Buffer.from(expected);
  const receivedBytes = Buffer.from(received);
  return (
    expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes)
  );
}
