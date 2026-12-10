import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type pg from 'pg';

const FILE = /^(\d{4})_[a-z0-9_]+\.(up|down)\.sql$/;
const LOCK_KEY = 7_211_903; // arbitrary constant for pg_advisory_lock: one migrator at a time

export interface Migration {
  version: string;
  name: string;
  up: string;
  down?: string;
}

/** Loads NNNN_name.up.sql / .down.sql pairs from `dir`, ordered by version. */
export async function loadMigrations(dir: string): Promise<Migration[]> {
  const byVersion = new Map<string, Migration>();
  // The migrations dir comes from operator config (MIGRATIONS_DIR), never from request input.
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- see above
  for (const file of (await readdir(dir)).sort()) {
    const m = FILE.exec(file);
    if (!m) continue;
    const [, version = '', direction] = m;
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- file name matched FILE regex above
    const sql = await readFile(path.join(dir, file), 'utf8');
    const entry = byVersion.get(version) ?? {
      version,
      name: file.replace(/\.(up|down)\.sql$/, ''),
      up: '',
    };
    if (direction === 'up') entry.up = sql;
    else entry.down = sql;
    byVersion.set(version, entry);
  }
  const migrations = [...byVersion.values()];
  const missing = migrations.filter((m) => m.up === '');
  if (missing.length > 0)
    throw new Error(`missing .up.sql for ${missing.map((m) => m.name).join(', ')}`);
  return migrations;
}

async function withLock<T>(client: pg.PoolClient, fn: () => Promise<T>): Promise<T> {
  await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
  try {
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    return await fn();
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
  }
}

async function inTransaction(client: pg.PoolClient, fn: () => Promise<void>): Promise<void> {
  await client.query('BEGIN');
  try {
    await fn();
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

/** Applies every pending migration, each in its own transaction. Returns the names applied. */
export async function migrateUp(pool: pg.Pool, migrations: Migration[]): Promise<string[]> {
  const client = await pool.connect();
  try {
    return await withLock(client, async () => {
      const { rows } = await client.query<{ version: string }>(
        'SELECT version FROM schema_migrations',
      );
      const applied = new Set(rows.map((r) => r.version));
      const done: string[] = [];
      for (const m of migrations.filter((x) => !applied.has(x.version))) {
        await inTransaction(client, async () => {
          await client.query(m.up);
          await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [m.version]);
        });
        done.push(m.name);
      }
      return done;
    });
  } finally {
    client.release();
  }
}

/** Rolls back the most recently applied migration. Returns its name, or undefined if none. */
export async function migrateDown(
  pool: pg.Pool,
  migrations: Migration[],
): Promise<string | undefined> {
  const client = await pool.connect();
  try {
    return await withLock(client, async () => {
      const { rows } = await client.query<{ version: string }>(
        'SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1',
      );
      const version = rows[0]?.version;
      if (version === undefined) return undefined;
      const m = migrations.find((x) => x.version === version);
      if (!m?.down) throw new Error(`no .down.sql for applied migration ${version}`);
      const down = m.down;
      await inTransaction(client, async () => {
        await client.query(down);
        await client.query('DELETE FROM schema_migrations WHERE version = $1', [version]);
      });
      return m.name;
    });
  } finally {
    client.release();
  }
}
