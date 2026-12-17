import "server-only";
import { z } from "zod";

const localSecret = /change-in-production/;

const environmentSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    ANTHROPIC_API_KEY: z.string().default(""),
    AGENT_MODEL: z.string().default("claude-sonnet-5-5"),
    APP_DATABASE_PATH: z.string().default("data/app.db"),
    SESSION_SECRET: z.string().min(32),
    DEMO_ACCESS_CODE: z.string().default(""),
    DAILY_BUDGET_USD: z.coerce.number().positive().default(2),
    TICKETS_SERVICE_URL: z.url().default("http://localhost:4010"),
    TICKETS_SERVICE_TOKEN: z.string().min(16),
  })
  .refine(
    (environment) =>
      environment.NODE_ENV !== "production" ||
      !(
        localSecret.test(environment.SESSION_SECRET) ||
        localSecret.test(environment.TICKETS_SERVICE_TOKEN)
      ),
    { message: "Troque SESSION_SECRET e TICKETS_SERVICE_TOKEN antes de rodar em produção." },
  );

export type Environment = z.infer<typeof environmentSchema>;

let cached: Environment | undefined;

export function environment(): Environment {
  if (cached === undefined) {
    const parsed = environmentSchema.safeParse(process.env);
    if (!parsed.success) {
      throw new Error(`Invalid web environment:\n${z.prettifyError(parsed.error)}`);
    }
    cached = parsed.data;
  }
  return cached;
}
