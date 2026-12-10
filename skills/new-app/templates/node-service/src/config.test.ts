import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.ts';

const DB = 'postgres://app:pw@localhost:5432/app';

describe('loadConfig', () => {
  it('applies defaults (empty strings count as unset)', () => {
    expect(loadConfig({ DATABASE_URL: DB, VERSION: '' })).toEqual({
      port: 8080,
      logLevel: 'info',
      appEnv: 'dev',
      databaseUrl: DB,
      version: '0.0.0-dev',
      commit: 'unknown',
    });
  });

  it('reads every variable', () => {
    const c = loadConfig({
      DATABASE_URL: DB,
      PORT: '9000',
      LOG_LEVEL: 'debug',
      APP_ENV: 'prod',
      VERSION: '1.0.0',
      GIT_COMMIT: 'abc',
    });
    expect(c).toMatchObject({
      port: 9000,
      logLevel: 'debug',
      appEnv: 'prod',
      version: '1.0.0',
      commit: 'abc',
    });
  });

  it('fails fast listing every problem', () => {
    expect(() => loadConfig({ PORT: 'x', APP_ENV: 'staging' })).toThrow(ConfigError);
    expect(() => loadConfig({ PORT: 'x', APP_ENV: 'staging' })).toThrow(
      /PORT.*APP_ENV.*DATABASE_URL/,
    );
  });
});
