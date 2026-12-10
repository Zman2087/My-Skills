import { loadConfig } from './config.ts';
import { buildApp } from './http/app.ts';
import { createLogger } from './http/logger.ts';
import { NotesService } from './notes/service.ts';
import { PostgresNotesRepository } from './postgres/notes-repository.ts';
import { createPool, ping } from './postgres/pool.ts';

const SHUTDOWN_DRAIN_MS = 10_000;

const config = loadConfig(); // fails fast with every config problem listed
const logger = createLogger(config.logLevel);
const pool = createPool(config.databaseUrl);
pool.on('error', (err) => {
  logger.error({ err }, 'idle database client error');
});

const app = buildApp({
  service: new NotesService(new PostgresNotesRepository(pool)),
  ready: () => ping(pool),
  version: config.version,
  commit: config.commit,
  logger,
});

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, 'shutting down');
  const force = setTimeout(() => {
    logger.error('drain timed out, exiting');
    process.exit(1);
  }, SHUTDOWN_DRAIN_MS);
  force.unref();
  try {
    await app.close(); // stop accepting, wait for in-flight requests
    await pool.end();
    logger.info('shutdown complete');
  } catch (err) {
    logger.error({ err }, 'error during shutdown');
    process.exitCode = 1;
  }
}
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => void shutdown(signal));
}

try {
  await app.listen({ host: '0.0.0.0', port: config.port });
  logger.info({ port: config.port, env: config.appEnv, version: config.version }, 'listening');
} catch (err) {
  logger.fatal({ err }, 'failed to start');
  await pool.end();
  process.exit(1);
}
