import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";

const claimsSchema = z.object({ sid: z.string(), sub: z.string() });
export type SessionClaims = z.infer<typeof claimsSchema>;

function key(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export function signSessionToken(
  claims: SessionClaims,
  expiresAt: Date,
  secret: string,
): Promise<string> {
  return new SignJWT({ sid: claims.sid })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(expiresAt)
    .sign(key(secret));
}

export async function verifySessionToken(
  token: string,
  secret: string,
): Promise<SessionClaims | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ["HS256"] });
    const claims = claimsSchema.safeParse(payload);
    return claims.success ? claims.data : null;
  } catch {
    return null;
  }
}
