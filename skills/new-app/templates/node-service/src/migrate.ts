// `make migrate` (up) / `npm run migrate -- down`. Also runs in the container: node dist/migrate.js
import path from 'node:path';
import { loadConfig } from './config.ts';
import { createLogger } from './http/logger.ts';
import { loadMigrations, migrateDown, migrateUp } from './postgres/migrate.ts';
import { createPool } from './postgres/pool.ts';

const command = process.argv[2] ?? 'up';
const config = loadConfig();
const log = createLogger(config.logLevel);
const pool = createPool(config.databaseUrl, { max: 1 });
const dir = path.resolve(process.env.MIGRATIONS_DIR ?? 'migrations');

try {
  const migrations = await loadMigrations(dir);
  if (command === 'up') {
    const applied = await migrateUp(pool, migrations);
    log.info({ applied }, applied.length ? 'migrations applied' : 'database is up to date');
  } else if (command === 'down') {
    const reverted = await migrateDown(pool, migrations);
    log.info({ reverted }, reverted ? 'migration reverted' : 'nothing to revert');
  } else {
    throw new Error(`unknown command "${command}" (use up or down)`);
  }
} catch (err) {
  log.error({ err }, 'migration failed');
  process.exitCode = 1;
} finally {
  await pool.end();
}
