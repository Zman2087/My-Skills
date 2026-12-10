import {
  createServer,
  type IncomingHttpHeaders,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { NotFoundError, NotesApiError, ValidationError, type Note } from './domain.ts';
import { HttpNotesApi, MAX_RESPONSE_BYTES } from './http-notes-api.ts';

const ID = '0190f3a0-0000-7000-8000-000000000001';
const NOTE: Note = {
  id: ID,
  title: 'First',
  body: 'Hello',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

interface Seen {
  method: string | undefined;
  url: string | undefined;
  headers: IncomingHttpHeaders;
  body: string;
}

// A local stand-in for the notes service: each test sets `reply`, and `seen` records the request.
let reply: (res: ServerResponse) => void;
let seen: Seen | undefined;
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (c: Buffer) => (body += c.toString()));
    req.on('end', () => {
      seen = { method: req.method, url: req.url, headers: req.headers, body };
      reply(res);
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});
beforeEach(() => {
  seen = undefined;
});

const json =
  (status: number, body: unknown, type = 'application/json') =>
  (res: ServerResponse) => {
    res.writeHead(status, { 'content-type': type }).end(JSON.stringify(body));
  };
const problem = (status: number, extra: object = {}) =>
  json(
    status,
    { type: 'about:blank', title: 'Problem', status, detail: 'details here', ...extra },
    'application/problem+json',
  );

describe('HttpNotesApi requests', () => {
  it('lists with limit and cursor, sending accept, request id and the bearer token', async () => {
    reply = json(200, { items: [NOTE], next_cursor: 'abc' });
    const api = new HttpNotesApi({ baseUrl: `${baseUrl}/`, token: 'secret-token' });
    await expect(api.list({ limit: 5, cursor: 'c u' })).resolves.toEqual({
      items: [NOTE],
      next_cursor: 'abc',
    });
    expect(seen?.method).toBe('GET');
    expect(seen?.url).toBe('/v1/notes?limit=5&cursor=c+u');
    expect(seen?.headers.authorization).toBe('Bearer secret-token');
    expect(seen?.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    expect(seen?.headers.accept).toContain('application/problem+json');
  });

  it('sends no Authorization header without a token, and keeps a base path', async () => {
    reply = json(200, { items: [], next_cursor: null });
    await new HttpNotesApi({ baseUrl: `${baseUrl}/api` }).list({});
    expect(seen?.url).toBe('/api/v1/notes');
    expect(seen?.headers.authorization).toBeUndefined();
  });

  it('gets, creates, updates and deletes', async () => {
    const api = new HttpNotesApi({ baseUrl });
    reply = json(200, NOTE);
    await expect(api.get(ID)).resolves.toEqual(NOTE);
    expect(seen?.url).toBe(`/v1/notes/${ID}`);

    reply = json(201, NOTE);
    await expect(api.create({ title: 'First', body: 'Hello' })).resolves.toEqual(NOTE);
    expect(seen?.method).toBe('POST');
    expect(seen?.headers['content-type']).toBe('application/json');
    expect(JSON.parse(seen?.body ?? '')).toEqual({ title: 'First', body: 'Hello' });

    reply = json(200, { ...NOTE, title: 'Renamed' });
    await expect(api.update(ID, { title: 'Renamed' })).resolves.toMatchObject({ title: 'Renamed' });
    expect(seen?.method).toBe('PATCH');
    expect(JSON.parse(seen?.body ?? '')).toEqual({ title: 'Renamed' });

    reply = (res) => res.writeHead(204).end();
    await expect(api.delete(ID)).resolves.toBeUndefined();
    expect(seen?.method).toBe('DELETE');
  });

  it('percent-encodes ids in the path', async () => {
    reply = problem(404);
    await expect(new HttpNotesApi({ baseUrl }).get('../x')).rejects.toBeInstanceOf(NotFoundError);
    expect(seen?.url).toBe('/v1/notes/..%2Fx');
  });
});

describe('HttpNotesApi problem+json mapping', () => {
  const api = () => new HttpNotesApi({ baseUrl, token: 'secret-token' });

  it('404 -> NotFoundError with the id', async () => {
    reply = problem(404);
    await expect(api().delete(ID)).rejects.toEqual(new NotFoundError(ID));
  });

  it('422 -> ValidationError carrying the field errors', async () => {
    reply = problem(422, { errors: [{ field: 'title', message: 'must not be blank' }] });
    const err = await api()
      .create({ title: ' ' })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ValidationError);
    expect((err as ValidationError).errors).toEqual([
      { field: 'title', message: 'must not be blank' },
    ]);
    expect((err as Error).message).toBe('title: must not be blank');
  });

  it('400 -> ValidationError with the detail', async () => {
    reply = problem(400);
    await expect(api().list({ cursor: 'bad' })).rejects.toThrow(
      new ValidationError('details here'),
    );
  });

  it.each([
    [401, 'auth'],
    [403, 'auth'],
    [500, 'unavailable'],
    [503, 'unavailable'],
    [409, 'unexpected'],
  ])('%i -> NotesApiError(%s), without leaking the token', async (status, kind) => {
    reply = problem(status);
    const err = await api()
      .get(ID)
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotesApiError);
    expect(err).toMatchObject({ kind, status });
    expect(JSON.stringify(err) + String(err)).not.toContain('secret-token');
  });

  it('a non-problem error body still maps by status', async () => {
    reply = (res) => res.writeHead(422).end();
    await expect(api().create({ title: 'x' })).rejects.toThrow(
      'the notes API rejected the request',
    );
  });

  it('rejects bodies that are not JSON, the wrong shape, or too large', async () => {
    reply = (res) => res.writeHead(200, { 'content-type': 'text/html' }).end('<html>');
    await expect(api().get(ID)).rejects.toMatchObject({ kind: 'unexpected' });
    reply = json(200, { id: 1 });
    await expect(api().get(ID)).rejects.toThrow('unexpected response shape');
    reply = (res) => res.writeHead(200).end('x'.repeat(MAX_RESPONSE_BYTES + 1));
    await expect(api().get(ID)).rejects.toThrow('too large');
  });

  it('refuses redirects (they could carry the token elsewhere)', async () => {
    reply = (res) => res.writeHead(302, { location: 'http://other.invalid/' }).end();
    await expect(api().get(ID)).rejects.toMatchObject({ kind: 'unavailable' });
  });
});

describe('HttpNotesApi transport failures', () => {
  it('times out with AbortSignal.timeout', async () => {
    reply = () => undefined; // never answers
    const api = new HttpNotesApi({ baseUrl, timeoutMs: 50 });
    await expect(api.get(ID)).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('reports an unreachable API', async () => {
    const api = new HttpNotesApi({ baseUrl: 'http://127.0.0.1:1' });
    await expect(api.list({})).rejects.toMatchObject({ kind: 'unavailable' });
  });
});
