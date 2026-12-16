import { describe, expect, it } from "vitest";
import { signSessionToken, verifySessionToken } from "./session-token";

const secret = "a-session-secret-with-more-than-32-chars";
const claims = { sid: "session-1", sub: "employee-ana" };
const inOneHour = () => new Date(Date.now() + 60 * 60 * 1000);

describe("session token", () => {
  it("round-trips the session and the user", async () => {
    const token = await signSessionToken(claims, inOneHour(), secret);
    expect(await verifySessionToken(token, secret)).toEqual(claims);
  });

  it("rejects a token signed with another secret", async () => {
    const token = await signSessionToken(
      claims,
      inOneHour(),
      "another-secret-with-more-than-32-chars",
    );
    expect(await verifySessionToken(token, secret)).toBeNull();
  });

  it("rejects an expired token", async () => {
    const token = await signSessionToken(claims, new Date(Date.now() - 1000), secret);
    expect(await verifySessionToken(token, secret)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const token = await signSessionToken(claims, inOneHour(), secret);
    const [header, , signature] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ sid: "session-1", sub: "employee-carla" }),
    ).toString("base64url");
    expect(await verifySessionToken(`${header}.${forged}.${signature}`, secret)).toBeNull();
  });
});
