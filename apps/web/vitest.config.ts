import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const serverOnlyMarker = join(
  dirname(createRequire(import.meta.url).resolve("server-only")),
  "empty.js",
);

export default defineConfig({
  resolve: {
    alias: {
      "server-only": serverOnlyMarker,
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
