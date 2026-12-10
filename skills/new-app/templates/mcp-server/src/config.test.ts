import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.ts';

const URL_OK = 'http://localhost:8080';
const TOKEN = 'x'.repeat(32);

describe('loadConfig', () => {
  it('applies defaults (empty strings count as unset): stdio, no HTTP settings', () => {
    expect(loadConfig({ NOTES_API_URL: URL_OK, NOTES_API_TOKEN: '', LOG_LEVEL: '' })).toEqual({
      notesApiUrl: URL_OK,
      notesApiToken: undefined,
      logLevel: 'info',
      version: '0.0.0-dev',
      http: undefined,
    });
  });

  it('reads the HTTP transport settings', () => {
    const c = loadConfig({
      NOTES_API_URL: 'https://notes.example.com/base',
      NOTES_API_TOKEN: 'api-token',
      MCP_TRANSPORT: 'http',
      PORT: '9000',
      MCP_HTTP_TOKEN: TOKEN,
      MCP_ALLOWED_ORIGINS: 'http://localhost:6274, https://app.example.com ,',
      LOG_LEVEL: 'debug',
      VERSION: '1.2.3',
    });
    expect(c).toEqual({
      notesApiUrl: 'https://notes.example.com/base',
      notesApiToken: 'api-token',
      logLevel: 'debug',
      version: '1.2.3',
      http: {
        host: '127.0.0.1',
        port: 9000,
        token: TOKEN,
        allowedOrigins: ['http://localhost:6274', 'https://app.example.com'],
      },
    });
  });

  it.each([
    [{}, /NOTES_API_URL/],
    [{ NOTES_API_URL: 'ftp://files.example.com' }, /NOTES_API_URL/],
    [{ NOTES_API_URL: 'http://user:pw@localhost' }, /NOTES_API_URL: must not contain credentials/],
    [{ NOTES_API_URL: URL_OK, MCP_TRANSPORT: 'http' }, /MCP_HTTP_TOKEN: is required/],
    [{ NOTES_API_URL: URL_OK, MCP_TRANSPORT: 'http', MCP_HTTP_TOKEN: 'short' }, /at least 32/],
    [{ NOTES_API_URL: URL_OK, MCP_TRANSPORT: 'sse' }, /MCP_TRANSPORT/],
    [{ NOTES_API_URL: URL_OK, PORT: 'x', LOG_LEVEL: 'loud' }, /PORT.*LOG_LEVEL/],
  ])('rejects %j', (env, message) => {
    expect(() => loadConfig(env)).toThrow(ConfigError);
    expect(() => loadConfig(env)).toThrow(message);
  });

  it('never echoes a secret value in the error', () => {
    expect(() =>
      loadConfig({ NOTES_API_URL: URL_OK, MCP_TRANSPORT: 'http', MCP_HTTP_TOKEN: 'leaky-secret' }),
    ).toThrow(/^(?!.*leaky-secret).*$/);
  });
});
