import { pino, type Logger, type LoggerOptions } from 'pino';

/** JSON logs with the contract's field names: ts, level, msg (+ request_id, method, path, status, duration_ms). */
export function loggerOptions(level: string): LoggerOptions {
  return {
    level,
    base: null, // no pid/hostname noise
    messageKey: 'msg',
    timestamp: () => `,"ts":"${new Date().toISOString()}"`,
    formatters: { level: (label) => ({ level: label }) },
    redact: {
      paths: ['req.headers.authorization', 'req.headers.cookie', '*.password', '*.token'],
      censor: '[redacted]',
    },
  };
}

export function createLogger(level: string): Logger {
  return pino(loggerOptions(level));
}
