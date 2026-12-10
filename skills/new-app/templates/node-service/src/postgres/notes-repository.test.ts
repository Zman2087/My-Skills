import path from 'node:path';
import type pg from 'pg';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { getContainerRuntimeClient } from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NotesService } from '../notes/service.ts';
import { loadMigrations, migrateDown, migrateUp } from './migrate.ts';
import { PostgresNotesRepository } from './notes-repository.ts';
import { createPool, ping } from './pool.ts';

// Integration test against real PostgreSQL. Skipped (never failed) when Docker isn't available.
const dockerAvailable = await getContainerRuntimeClient().then(
  () => true,
  () => false,
);
if (!dockerAvailable) {
  console.warn('SKIP postgres repository tests: no container runtime (start Docker to run them)'); // eslint-disable-line no-console -- test skip notice
}

describe.skipIf(!dockerAvailable)('PostgresNotesRepository (testcontainers)', () => {
  let container: StartedPostgreSqlContainer;
  let pool: pg.Pool;
  let repo: PostgresNotesRepository;

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:17-alpine').start();
    pool = createPool(container.getConnectionUri(), { max: 2 });
    const migrations = await loadMigrations(path.resolve('migrations'));
    expect(await migrateUp(pool, migrations)).toEqual(['0001_create_notes']);
    expect(await migrateUp(pool, migrations)).toEqual([]); // idempotent
    expect(await migrateDown(pool, migrations)).toBe('0001_create_notes');
    await migrateUp(pool, migrations);
    repo = new PostgresNotesRepository(pool);
  });

  afterAll(async () => {
    await pool.end();
    await container.stop();
  });

  it('pings', async () => {
    await expect(ping(pool)).resolves.toBeUndefined();
  });

  it('round-trips CRUD and pagination through the service', async () => {
    const service = new NotesService(repo);
    const created = [];
    for (let i = 0; i < 5; i++) created.push(await service.create({ title: `n${i}`, body: 'b' }));
    expect(await repo.findById(created[0]?.id ?? '')).toEqual(created[0]);

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await service.list(2, cursor);
      seen.push(...page.items.map((n) => n.title));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toEqual(['n4', 'n3', 'n2', 'n1', 'n0']);

    const id = created[1]?.id ?? '';
    const updated = await service.update(id, { title: 'renamed' });
    expect(updated).toMatchObject({ id, title: 'renamed', body: 'b' });
    expect(
      await repo.update('00000000-0000-7000-8000-000000000000', {
        title: 'x',
        body: '',
        updatedAt: new Date(),
      }),
    ).toBeUndefined();
    expect(await repo.delete(id)).toBe(true);
    expect(await repo.delete(id)).toBe(false);
    expect(await repo.findById(id)).toBeUndefined();
  });
});
