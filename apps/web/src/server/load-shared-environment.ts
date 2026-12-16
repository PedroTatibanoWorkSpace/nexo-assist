import { existsSync } from "node:fs";
import { resolve } from "node:path";

export function loadSharedEnvironment(): void {
  const sharedEnvironment = resolve(process.cwd(), "../../.env.local");
  if (existsSync(sharedEnvironment)) {
    process.loadEnvFile(sharedEnvironment);
  }
}
