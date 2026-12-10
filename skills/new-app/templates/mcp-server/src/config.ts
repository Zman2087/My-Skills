import { z } from 'zod';
import { LOG_LEVELS, type LogLevel } from './logger.ts';

// Empty strings in .env mean "not set", so defaults apply.
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), schema);

/** MCP_HTTP_TOKEN is a shared secret: long enough that guessing it is hopeless. */
export const HTTP_TOKEN_MIN = 32;

const envSchema = z
  .object({
    NOTES_API_URL: z
      .url({ protocol: /^https?$/, error: 'is required and must be an http(s) URL' })
      .refine((u) => !new URL(u).username && !new URL(u).password, {
        error: 'must not contain credentials (use NOTES_API_TOKEN)',
      }),
    NOTES_API_TOKEN: optional(z.string().min(1).optional()),
    MCP_TRANSPORT: optional(z.enum(['stdio', 'http']).default('stdio')),
    PORT: optional(z.coerce.number().int().min(1).max(65535).default(8080)),
    MCP_HTTP_HOST: optional(z.string().min(1).default('127.0.0.1')),
    MCP_HTTP_TOKEN: optional(
      z.string().min(HTTP_TOKEN_MIN, `must be at least ${HTTP_TOKEN_MIN} characters`).optional(),
    ),
    MCP_ALLOWED_ORIGINS: optional(z.string().default('')),
    LOG_LEVEL: optional(z.enum(LOG_LEVELS).default('info')),
    VERSION: optional(z.string().default('0.0.0-dev')),
  })
  .superRefine((e, ctx) => {
    if (e.MCP_TRANSPORT === 'http' && e.MCP_HTTP_TOKEN === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['MCP_HTTP_TOKEN'],
        message: 'is required when MCP_TRANSPORT=http',
      });
    }
  });

export interface HttpConfig {
  host: string;
  port: number;
  token: string;
  allowedOrigins: string[];
}

export interface Config {
  notesApiUrl: string;
  notesApiToken: string | undefined;
  logLevel: LogLevel;
  version: string;
  /** Set only when MCP_TRANSPORT=http. */
  http: HttpConfig | undefined;
}

export class ConfigError extends Error {
  override name = 'ConfigError';
}

/** Reads and validates configuration from environment variables. Throws ConfigError listing every problem. */
export function loadConfig(env: Record<string, string | undefined> = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    // Messages name the variable and the rule, never the value (it may be a secret).
    const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new ConfigError(`invalid configuration: ${problems.join('; ')}`);
  }
  const e = parsed.data;
  return {
    notesApiUrl: e.NOTES_API_URL,
    notesApiToken: e.NOTES_API_TOKEN,
    logLevel: e.LOG_LEVEL,
    version: e.VERSION,
    http:
      e.MCP_TRANSPORT === 'http' && e.MCP_HTTP_TOKEN !== undefined
        ? {
            host: e.MCP_HTTP_HOST,
            port: e.PORT,
            token: e.MCP_HTTP_TOKEN,
            allowedOrigins: e.MCP_ALLOWED_ORIGINS.split(',')
              .map((o) => o.trim())
              .filter((o) => o !== ''),
          }
        : undefined,
  };
}
