import { serve } from "@hono/node-server";
import type { LegacyBehavior } from "../legacy/legacy-instability";
import { createTestApp } from "./create-test-app";

export { seededAt, testToken } from "./create-test-app";

export async function startTestServer(legacy: Partial<LegacyBehavior> = {}, seed = 7) {
  const { app, database } = createTestApp(legacy, seed);
  const { server, port } = await new Promise<{ server: ReturnType<typeof serve>; port: number }>(
    (resolve) => {
      const server = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" }, (address) =>
        resolve({ server, port: address.port }),
      );
    },
  );
  return {
    url: `http://127.0.0.1:${port}`,
    database,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
