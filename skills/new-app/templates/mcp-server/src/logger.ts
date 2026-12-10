/**
 * JSON-lines logger that writes to STDERR only. On the stdio transport, stdout carries the MCP
 * protocol, so a single stray console.log there corrupts the stream: never write to stdout.
 */
export const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'silent'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export type LogFields = Record<string, unknown>;

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
}

/** Field names whose values are never logged. */
const SECRET_KEY = /token|authorization|password|secret|cookie/i;

export interface LogSink {
  write(line: string): unknown;
}

/**
 * Creates a logger that emits `{"ts","level","msg",...fields}` lines at or above `level`.
 * @param sink where lines go; defaults to process.stderr (tests pass an array-backed sink).
 */
export function createLogger(level: LogLevel, sink: LogSink = process.stderr): Logger {
  const threshold = LOG_LEVELS.indexOf(level);
  const emit = (lvl: Exclude<LogLevel, 'silent'>, msg: string, fields: LogFields = {}) => {
    if (LOG_LEVELS.indexOf(lvl) < threshold) return;
    const entry = { ts: new Date().toISOString(), level: lvl, msg, ...redact(fields) };
    sink.write(`${JSON.stringify(entry)}\n`);
  };
  return {
    debug: (msg, fields) => {
      emit('debug', msg, fields);
    },
    info: (msg, fields) => {
      emit('info', msg, fields);
    },
    warn: (msg, fields) => {
      emit('warn', msg, fields);
    },
    error: (msg, fields) => {
      emit('error', msg, fields);
    },
  };
}

function redact(fields: LogFields): LogFields {
  const out: LogFields = {};
  for (const [key, value] of Object.entries(fields)) {
    // eslint-disable-next-line security/detect-object-injection -- keys come from our own call sites
    out[key] = SECRET_KEY.test(key)
      ? '[redacted]'
      : value instanceof Error
        ? describe(value)
        : value;
  }
  return out;
}

/** Errors are logged as name + message only: stacks stay out of shared logs. */
function describe(err: Error): { name: string; message: string } {
  return { name: err.name, message: err.message };
}
