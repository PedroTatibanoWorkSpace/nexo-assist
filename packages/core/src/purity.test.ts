import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = import.meta.dirname;
const allowedPackages = ["zod", "date-fns", "@date-fns/tz"];
const forbiddenCalls = [
  /Date\.now\(/,
  /new Date\(\)/,
  /Math\.random\(/,
  /process\.env/,
  /\basync\b/,
];

const domainFiles = readdirSync(sourceRoot, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".ts") && !path.endsWith(".test.ts"))
  .filter((path) => !path.startsWith("testing"))
  .map((path) => ({ path, source: readFileSync(join(sourceRoot, path), "utf8") }));

describe("core purity", () => {
  it.each(domainFiles)("$path takes time and randomness as input and does no I/O", ({ source }) => {
    for (const pattern of forbiddenCalls) {
      expect(source).not.toMatch(pattern);
    }
  });

  it.each(domainFiles)("$path imports only the domain and pure libraries", ({ source }) => {
    const imported = [...source.matchAll(/from "([^"]+)"/g)].map((match) => match[1] ?? "");
    const external = imported.filter((specifier) => !specifier.startsWith("."));
    expect(external.filter((specifier) => !allowedPackages.includes(specifier))).toEqual([]);
  });
});
