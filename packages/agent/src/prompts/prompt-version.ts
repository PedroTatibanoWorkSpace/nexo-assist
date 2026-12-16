import { createHash } from "node:crypto";

export function stampPrompt(name: string, ...parts: string[]): string {
  return `${name}@${createHash("sha256").update(parts.join("\n")).digest("hex").slice(0, 8)}`;
}
