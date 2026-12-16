import { z } from "zod";

const rate = z.coerce.number().min(0).max(1);

const latencyRange = z
  .string()
  .regex(/^\d+-\d+$/)
  .transform((range) => {
    const [min = 0, max = 0] = range.split("-").map(Number);
    return { min, max };
  });

const outageWindow = z
  .string()
  .transform((window) => window.split("/").map((moment) => new Date(moment)))
  .pipe(z.tuple([z.date(), z.date()]))
  .transform(([start, end]) => ({ start, end }));

const environmentSchema = z.object({
  TICKETS_PORT: z.coerce.number().int().default(4010),
  TICKETS_DATABASE_PATH: z.string().default("data/tickets.db"),
  TICKETS_SERVICE_TOKEN: z.string().min(16),
  LEGACY_FAILURE_RATE: rate.default(0.15),
  LEGACY_TIMEOUT_RATE: rate.default(0.05),
  LEGACY_LATENCY_MS: latencyRange.default({ min: 50, max: 400 }),
  LEGACY_OUTAGE: z
    .string()
    .optional()
    .transform((window) => (window ? outageWindow.parse(window) : null)),
  LEGACY_SEED: z.coerce.number().int().optional(),
});

export type Environment = z.infer<typeof environmentSchema>;

export function readEnvironment(source: NodeJS.ProcessEnv): Environment {
  const parsed = environmentSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid tickets service environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
