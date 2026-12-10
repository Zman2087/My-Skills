#!/usr/bin/env node
// Wiring only: config, logger, notes API client, MCP server, transport. Logs go to stderr.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { ConfigError, loadConfig, type Config } from './config.ts';
import { createLogger, type Logger } from './logger.ts';
import { createMcpHttpServer } from './mcp/http-server.ts';
import { createNotesServer } from './mcp/server.ts';
import { HttpNotesApi } from './notes/http-notes-api.ts';

const SHUTDOWN_DRAIN_MS = 10_000;

let config: Config;
try {
  config = loadConfig();
} catch (err) {
  if (!(err instanceof ConfigError)) throw err;
  process.stderr.write(`${err.message}\n`);
  process.exit(1);
}
const logger = createLogger(config.logLevel);
const api = new HttpNotesApi({ baseUrl: config.notesApiUrl, token: config.notesApiToken });
const newServer = () => createNotesServer({ api, logger, version: config.version });

if (config.http) {
  await serveHttp(config.http, logger);
} else {
  const server = newServer();
  await server.connect(new StdioServerTransport());
  logger.info('ready', { transport: 'stdio', version: config.version });
  onSignal(async () => {
    await server.close();
  }, logger);
}

async function serveHttp(http: NonNullable<Config['http']>, log: Logger): Promise<void> {
  const server = createMcpHttpServer({ ...http, createMcpServer: newServer, logger: log });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(http.port, http.host, resolve);
  });
  log.info('ready', { transport: 'http', host: http.host, port: http.port, path: '/mcp' });
  onSignal(
    () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
        server.closeIdleConnections();
      }),
    log,
  );
}

/** Graceful shutdown on SIGTERM/SIGINT: run `stop`, give up after SHUTDOWN_DRAIN_MS. */
function onSignal(stop: () => Promise<void>, log: Logger): void {
  let stopping = false;
  const handler = (signal: string) => {
    if (stopping) return;
    stopping = true;
    log.info('shutting down', { signal });
    setTimeout(() => {
      log.error('drain timed out, exiting');
      process.exit(1);
    }, SHUTDOWN_DRAIN_MS).unref();
    stop().then(
      () => {
        log.info('shutdown complete');
      },
      (err: unknown) => {
        log.error('error during shutdown', { err });
        process.exitCode = 1;
      },
    );
  };
  for (const signal of ['SIGTERM', 'SIGINT'] as const) process.once(signal, handler);
}
