import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLogger } from '../logger.ts';
import { MemoryNotesApi } from '../notes/testing/memory-notes-api.ts';
import { createMcpHttpServer, MAX_BODY_BYTES } from './http-server.ts';
import { createNotesServer } from './server.ts';

const TOKEN = 't'.repeat(40);
const ALLOWED = 'http://localhost:6274';
const LIST = { jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} };

let server: Server;
let url: string;
const logLines: string[] = [];

beforeAll(async () => {
  const api = new MemoryNotesApi();
  const logger = createLogger('info', { write: (l: string) => logLines.push(l) });
  server = createMcpHttpServer({
    host: '127.0.0.1',
    token: TOKEN,
    allowedOrigins: [ALLOWED],
    createMcpServer: () => createNotesServer({ api, logger, version: 'test' }),
    logger,
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

function post(headers: Record<string, string> = {}, body: string = JSON.stringify(LIST)) {
  return fetch(`${url}/mcp`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${TOKEN}`,
      'content-type': 'application/json',
      accept: 'application/json, text/event-stream',
      ...headers,
    },
    body,
  });
}

describe('Streamable HTTP transport', () => {
  it('GET /healthz needs no token', async () => {
    const res = await fetch(`${url}/healthz`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
    expect(res.headers.get('x-request-id')).toBeTruthy();
  });

  it('serves tools/list with a valid token', async () => {
    const res = await post({ 'x-request-id': 'req-123' });
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toBe('req-123');
    const body = (await res.json()) as { result: { tools: { name: string }[] } };
    expect(body.result.tools).toHaveLength(5);
    expect(logLines.join('')).toContain('"request_id":"req-123"');
  });

  it.each([
    ['no token', { authorization: '' }],
    ['wrong token', { authorization: 'Bearer nope' }],
    ['wrong scheme', { authorization: `Basic ${TOKEN}` }],
  ])('401 with %s', async (_, headers) => {
    const res = await post(headers);
    expect(res.status).toBe(401);
    expect(res.headers.get('www-authenticate')).toBe('Bearer');
  });

  it('403 for a browser Origin that is not allowed (DNS rebinding), even with the token', async () => {
    const res = await post({ origin: 'http://evil.example' });
    expect(res.status).toBe(403);
    expect(await res.text()).toContain('origin not allowed');
  });

  it('accepts an allowed Origin', async () => {
    expect((await post({ origin: ALLOWED })).status).toBe(200);
  });

  it('403 for a non-loopback Host header while bound to loopback', async () => {
    // fetch won't let us override Host, so speak raw HTTP.
    const { request } = await import('node:http');
    const status = await new Promise<number | undefined>((resolve, reject) => {
      const req = request(`${url}/mcp`, {
        method: 'POST',
        headers: { host: 'attacker.example', authorization: `Bearer ${TOKEN}` },
      });
      req.on('response', (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end(JSON.stringify(LIST));
    });
    expect(status).toBe(403);
  });

  it('405 for GET /mcp (stateless: no SSE stream), 404 elsewhere', async () => {
    const get = await fetch(`${url}/mcp`, { headers: { authorization: `Bearer ${TOKEN}` } });
    expect(get.status).toBe(405);
    expect((await fetch(`${url}/other`)).status).toBe(404);
  });

  it('400 for malformed JSON, 413 for oversized bodies', async () => {
    expect((await post({}, '{not json')).status).toBe(400);
    expect((await post({}, 'x'.repeat(MAX_BODY_BYTES + 1))).status).toBe(413);
  });
});
