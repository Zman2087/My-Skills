import type { FastifyInstance } from 'fastify';
import { pino } from 'pino';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NotesService } from '../notes/service.ts';
import { MemoryNotesRepository } from '../notes/testing/memory-repository.ts';
import { buildApp } from './app.ts';

const JSON_HEADERS = { 'content-type': 'application/json' };
const MISSING = '00000000-0000-7000-8000-000000000000';

let app: FastifyInstance;
let ready: () => Promise<void>;
let repo: MemoryNotesRepository;

beforeEach(async () => {
  repo = new MemoryNotesRepository();
  ready = () => Promise.resolve();
  app = buildApp({
    service: new NotesService(repo),
    ready: () => ready(),
    version: '1.2.3',
    commit: 'abc123',
    logger: pino({ level: 'silent' }),
  });
  await app.ready();
});
afterEach(async () => {
  await app.close();
});

async function create(title = 'Hello', body = 'World') {
  const res = await app.inject({ method: 'POST', url: '/v1/notes', payload: { title, body } });
  expect(res.statusCode).toBe(201);
  return res.json<{ id: string; title: string; body: string }>();
}

function expectProblem(
  res: { statusCode: number; headers: Record<string, unknown>; json: () => unknown },
  status: number,
  instance: string,
) {
  expect(res.statusCode).toBe(status);
  expect(res.headers['content-type']).toMatch(/^application\/problem\+json/);
  const body = res.json() as Record<string, unknown>;
  expect(body).toMatchObject({ status, instance });
  expect([typeof body.type, typeof body.title, typeof body.detail]).toEqual([
    'string',
    'string',
    'string',
  ]);
}

describe('system endpoints', () => {
  it('GET /healthz', async () => {
    const res = await app.inject({ url: '/healthz' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
  });

  it('GET /readyz ok and 503 when the database is down', async () => {
    expect((await app.inject({ url: '/readyz' })).json()).toEqual({ status: 'ok' });
    ready = () => Promise.reject(new Error('down'));
    const res = await app.inject({ url: '/readyz' });
    expectProblem(res, 503, '/readyz');
  });

  it('GET /version', async () => {
    const res = await app.inject({ url: '/version' });
    expect(res.json()).toEqual({ version: '1.2.3', commit: 'abc123' });
  });
});

describe('middleware', () => {
  it('generates a request id and sets security headers', async () => {
    const res = await app.inject({ url: '/healthz' });
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('echoes a valid X-Request-ID and replaces an invalid one', async () => {
    const ok = await app.inject({ url: '/healthz', headers: { 'x-request-id': 'req-123' } });
    expect(ok.headers['x-request-id']).toBe('req-123');
    const bad = await app.inject({ url: '/healthz', headers: { 'x-request-id': 'a b\nc' } });
    expect(bad.headers['x-request-id']).not.toBe('a b\nc');
  });

  it('returns a 404 problem for unknown routes, with headers', async () => {
    const res = await app.inject({ url: '/nope?x=1' });
    expectProblem(res, 404, '/nope');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/notes',
      headers: JSON_HEADERS,
      payload: '{"title":',
    });
    expectProblem(res, 400, '/v1/notes');
  });

  it('returns 413 for bodies over 1 MiB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/notes',
      headers: JSON_HEADERS,
      payload: JSON.stringify({ title: 'x', body: 'y'.repeat(1024 * 1024) }),
    });
    expectProblem(res, 413, '/v1/notes');
  });

  it('returns a generic 500 problem for unexpected errors', async () => {
    repo.findById = () => Promise.reject(new Error('connection reset: secret details'));
    const res = await app.inject({ url: `/v1/notes/${MISSING}` });
    expectProblem(res, 500, `/v1/notes/${MISSING}`);
    expect(res.body).not.toContain('secret');
  });
});

describe('/v1/notes', () => {
  it('POST creates and returns 201 with Location', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/notes', payload: { title: 'T' } });
    expect(res.statusCode).toBe(201);
    const note = res.json<Record<string, string>>();
    expect(res.headers.location).toBe(`/v1/notes/${note.id ?? ''}`);
    expect(note).toMatchObject({ title: 'T', body: '' });
    expect(Object.keys(note).sort()).toEqual(['body', 'created_at', 'id', 'title', 'updated_at']);
  });

  it('POST validates with 422 and field errors', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/notes',
      payload: { title: '', body: 5, extra: true },
    });
    expectProblem(res, 422, '/v1/notes');
    const body = res.json<{ type: string; errors: { field: string }[] }>();
    expect(body.type).toBe('https://example.com/problems/validation-error');
    expect(body.errors.map((e) => e.field).sort()).toEqual(['body', 'extra', 'title']);
  });

  it('POST reports a missing title as required', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/notes', payload: { body: 'x' } });
    expect(res.json<{ errors: unknown[] }>().errors).toEqual([
      { field: 'title', message: 'is required' },
    ]);
  });

  it('POST rejects a blank title (business rule) with 422', async () => {
    const res = await app.inject({ method: 'POST', url: '/v1/notes', payload: { title: '  ' } });
    expectProblem(res, 422, '/v1/notes');
  });

  it('GET by id returns the note or 404', async () => {
    const note = await create();
    const res = await app.inject({ url: `/v1/notes/${note.id}` });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id: note.id, title: 'Hello' });
    expectProblem(await app.inject({ url: `/v1/notes/${MISSING}` }), 404, `/v1/notes/${MISSING}`);
    expectProblem(await app.inject({ url: '/v1/notes/not-a-uuid' }), 404, '/v1/notes/not-a-uuid');
  });

  it('GET list pages with next_cursor', async () => {
    for (let i = 0; i < 3; i++) await create(`n${i}`);
    const p1 = (await app.inject({ url: '/v1/notes?limit=2' })).json<{
      items: { title: string }[];
      next_cursor: string | null;
    }>();
    expect(p1.items).toHaveLength(2);
    expect(p1.next_cursor).toEqual(expect.any(String));
    const p2 = (
      await app.inject({ url: `/v1/notes?limit=2&cursor=${p1.next_cursor ?? ''}` })
    ).json<{ items: unknown[]; next_cursor: string | null }>();
    expect(p2.items).toHaveLength(1);
    expect(p2.next_cursor).toBeNull();
  });

  it.each(['limit=0', 'limit=101', 'limit=abc', 'cursor=bogus'])(
    'GET list rejects %s with 422',
    async (q) => {
      expectProblem(await app.inject({ url: `/v1/notes?${q}` }), 422, '/v1/notes');
    },
  );

  it('PATCH updates, 404s and validates', async () => {
    const note = await create();
    const res = await app.inject({
      method: 'PATCH',
      url: `/v1/notes/${note.id}`,
      payload: { body: 'changed' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ title: 'Hello', body: 'changed' });
    expectProblem(
      await app.inject({ method: 'PATCH', url: `/v1/notes/${MISSING}`, payload: { body: 'x' } }),
      404,
      `/v1/notes/${MISSING}`,
    );
    expectProblem(
      await app.inject({
        method: 'PATCH',
        url: `/v1/notes/${note.id}`,
        payload: { title: 'x'.repeat(201) },
      }),
      422,
      `/v1/notes/${note.id}`,
    );
    expectProblem(
      await app.inject({ method: 'PATCH', url: `/v1/notes/${note.id}`, payload: {} }),
      422,
      `/v1/notes/${note.id}`,
    );
  });

  it('DELETE returns 204 then 404', async () => {
    const note = await create();
    const res = await app.inject({ method: 'DELETE', url: `/v1/notes/${note.id}` });
    expect(res.statusCode).toBe(204);
    expect(res.body).toBe('');
    expectProblem(
      await app.inject({ method: 'DELETE', url: `/v1/notes/${note.id}` }),
      404,
      `/v1/notes/${note.id}`,
    );
  });
});
