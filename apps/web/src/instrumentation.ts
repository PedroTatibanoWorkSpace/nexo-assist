export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  const { existsSync } = await import("node:fs");
  const { resolve } = await import("node:path");
  const sharedEnvironment = resolve(process.cwd(), "../../.env.local");
  if (existsSync(sharedEnvironment)) {
    process.loadEnvFile(sharedEnvironment);
  }
}
