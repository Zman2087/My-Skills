import { beforeEach, describe, expect, it } from 'vitest';
import { decodeCursor, encodeCursor } from './cursor.ts';
import { NotFoundError, ValidationError } from './domain.ts';
import { uuidv7 } from './ids.ts';
import { NotesService } from './service.ts';
import { MemoryNotesRepository } from './testing/memory-repository.ts';

const T0 = Date.parse('2026-01-01T00:00:00.000Z');

function setup() {
  let tick = 0;
  let seq = 0;
  const repo = new MemoryNotesRepository();
  const service = new NotesService(repo, {
    now: () => new Date(T0 + tick++ * 1000),
    newId: () => `00000000-0000-7000-8000-${String(++seq).padStart(12, '0')}`,
  });
  return { repo, service };
}

describe('NotesService', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => {
    s = setup();
  });

  it('creates a note with defaults and timestamps', async () => {
    const note = await s.service.create({ title: 'First' });
    expect(note).toMatchObject({ title: 'First', body: '' });
    expect(note.createdAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(note.updatedAt).toEqual(note.createdAt);
    expect(await s.service.get(note.id)).toEqual(note);
  });

  it.each([
    [{ title: '   ' }, 'title', 'must not be blank'],
    [{ title: 'x'.repeat(201) }, 'title', 'must be at most 200 characters'],
    [{ title: 'ok', body: 'x'.repeat(10_001) }, 'body', 'must be at most 10000 characters'],
  ])('rejects invalid input %#', async (input, field, message) => {
    const err = await s.service.create(input).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).errors).toEqual([{ field, message }]);
  });

  it('accepts the boundary lengths', async () => {
    await expect(
      s.service.create({ title: 'x'.repeat(200), body: 'y'.repeat(10_000) }),
    ).resolves.toBeDefined();
  });

  it('throws NotFoundError for unknown ids', async () => {
    const id = '00000000-0000-7000-8000-999999999999';
    await expect(s.service.get(id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(s.service.update(id, { title: 'x' })).rejects.toBeInstanceOf(NotFoundError);
    await expect(s.service.delete(id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('updates only the given fields and bumps updated_at', async () => {
    const note = await s.service.create({ title: 'Old', body: 'keep' });
    const updated = await s.service.update(note.id, { title: 'New' });
    expect(updated).toMatchObject({ id: note.id, title: 'New', body: 'keep' });
    expect(updated.updatedAt.getTime()).toBeGreaterThan(note.updatedAt.getTime());
    expect(updated.createdAt).toEqual(note.createdAt);
  });

  it('rejects an empty or invalid patch', async () => {
    const note = await s.service.create({ title: 'a' });
    await expect(s.service.update(note.id, {})).rejects.toBeInstanceOf(ValidationError);
    await expect(s.service.update(note.id, { title: '' })).rejects.toBeInstanceOf(ValidationError);
  });

  it('fails when the note vanishes between read and write', async () => {
    const note = await s.service.create({ title: 'a' });
    s.repo.update = () => Promise.resolve(undefined);
    await expect(s.service.update(note.id, { body: 'b' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('deletes', async () => {
    const note = await s.service.create({ title: 'a' });
    await s.service.delete(note.id);
    await expect(s.service.get(note.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('pages newest first with a cursor that round-trips', async () => {
    for (let i = 1; i <= 5; i++) await s.service.create({ title: `n${i}` });
    const p1 = await s.service.list(2);
    expect(p1.items.map((n) => n.title)).toEqual(['n5', 'n4']);
    expect(p1.nextCursor).not.toBeNull();
    const p2 = await s.service.list(2, p1.nextCursor ?? undefined);
    expect(p2.items.map((n) => n.title)).toEqual(['n3', 'n2']);
    const p3 = await s.service.list(2, p2.nextCursor ?? undefined);
    expect(p3.items.map((n) => n.title)).toEqual(['n1']);
    expect(p3.nextCursor).toBeNull();
  });

  it('breaks created_at ties by id', async () => {
    const repo = new MemoryNotesRepository();
    let seq = 0;
    const service = new NotesService(repo, {
      now: () => new Date(T0),
      newId: () => `00000000-0000-7000-8000-${String(++seq).padStart(12, '0')}`,
    });
    for (let i = 1; i <= 3; i++) await service.create({ title: `n${i}` });
    const p1 = await service.list(2);
    const p2 = await service.list(2, p1.nextCursor ?? undefined);
    expect([...p1.items, ...p2.items].map((n) => n.title)).toEqual(['n3', 'n2', 'n1']);
  });

  it.each([0, 101, 1.5])('rejects limit %s', async (limit) => {
    await expect(s.service.list(limit)).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects a tampered cursor', async () => {
    await expect(s.service.list(10, 'not-a-cursor')).rejects.toBeInstanceOf(ValidationError);
    const bad = Buffer.from(JSON.stringify({ t: 'yesterday', id: 'x' })).toString('base64url');
    await expect(s.service.list(10, bad)).rejects.toBeInstanceOf(ValidationError);
  });

  it('uses real UUIDv7 ids and the system clock by default', async () => {
    const service = new NotesService(new MemoryNotesRepository());
    const note = await service.create({ title: 'a' });
    expect(note.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe('cursor', () => {
  it('round-trips', () => {
    const c = { createdAt: new Date(T0), id: '00000000-0000-7000-8000-000000000001' };
    expect(decodeCursor(encodeCursor(c))).toEqual(c);
  });
});

describe('uuidv7', () => {
  it('encodes the timestamp and sorts by time', () => {
    const zero = Buffer.alloc(10);
    const a = uuidv7(T0, zero);
    const b = uuidv7(T0 + 1, zero);
    expect(a.slice(0, 13).replace('-', '')).toBe(T0.toString(16).padStart(12, '0'));
    expect(a < b).toBe(true);
    expect(a[14]).toBe('7');
  });
});
