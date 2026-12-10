import { describe, expect, it } from 'vitest';
import { createLogger } from './logger.ts';

function capture(level: Parameters<typeof createLogger>[0]) {
  const lines: string[] = [];
  const logger = createLogger(level, { write: (line: string) => lines.push(line) });
  const entries = () => lines.map((l) => JSON.parse(l) as Record<string, unknown>);
  return { logger, entries };
}

describe('createLogger', () => {
  it('writes one JSON object per line with ts, level, msg and fields', () => {
    const { logger, entries } = capture('debug');
    logger.debug('d');
    logger.info('hello', { tool: 'get_note' });
    logger.warn('w');
    logger.error('e');
    expect(entries().map((e) => e.level)).toEqual(['debug', 'info', 'warn', 'error']);
    expect(entries()[1]).toMatchObject({ msg: 'hello', tool: 'get_note' });
    expect(typeof entries()[1]?.ts).toBe('string');
  });

  it('drops entries below the level, and everything when silent', () => {
    const warn = capture('warn');
    warn.logger.info('skip');
    warn.logger.error('keep');
    expect(warn.entries().map((e) => e.msg)).toEqual(['keep']);
    const silent = capture('silent');
    silent.logger.error('skip');
    expect(silent.entries()).toEqual([]);
  });

  it('redacts secret-looking fields and logs errors without stacks', () => {
    const { logger, entries } = capture('info');
    logger.info('x', { token: 'abc', Authorization: 'Bearer abc', err: new TypeError('boom') });
    expect(entries()[0]).toMatchObject({
      token: '[redacted]',
      Authorization: '[redacted]',
      err: { name: 'TypeError', message: 'boom' },
    });
    expect(JSON.stringify(entries())).not.toContain('abc');
  });
});
