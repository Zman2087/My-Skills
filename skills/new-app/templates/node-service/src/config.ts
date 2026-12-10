import { z } from 'zod';

// Empty strings in .env mean "not set", so defaults apply.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema);

const envSchema = z.object({
  PORT: optional(z.coerce.number().int().min(1).max(65535).default(8080)),
  LOG_LEVEL: optional(
    z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).default('info'),
  ),
  APP_ENV: optional(z.enum(['dev', 'test', 'prod']).default('dev')),
  DATABASE_URL: z
    .string({ error: 'is required' })
    .regex(/^postgres(ql)?:\/\//, 'must be a postgres:// or postgresql:// URL'),
  VERSION: optional(z.string().default('0.0.0-dev')),
  GIT_COMMIT: optional(z.string().default('unknown')),
});

export interface Config {
  port: number;
  logLevel: string;
  appEnv: 'dev' | 'test' | 'prod';
  databaseUrl: string;
  version: string;
  commit: string;
}

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** Reads and validates configuration from environment variables. Throws ConfigError listing every problem. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new ConfigError(`invalid configuration: ${problems.join('; ')}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    logLevel: e.LOG_LEVEL,
    appEnv: e.APP_ENV,
    databaseUrl: e.DATABASE_URL,
    version: e.VERSION,
    commit: e.GIT_COMMIT,
  };
}
