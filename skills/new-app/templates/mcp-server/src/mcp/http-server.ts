import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { HttpConfig } from '../config.ts';
import type { Logger } from '../logger.ts';

/** Largest JSON-RPC request body accepted on /mcp. */
export const MAX_BODY_BYTES = 1024 * 1024;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export interface McpHttpServerOptions extends Pick<
  HttpConfig,
  'host' | 'token' | 'allowedOrigins'
> {
  /** Builds a fresh MCP server for each request (stateless Streamable HTTP). */
  createMcpServer: () => McpServer;
  logger: Logger;
}

/**
 * The Streamable HTTP transport on POST /mcp (stateless: no sessions, JSON responses), plus GET /healthz.
 * Every /mcp request must pass, in order: Origin check (DNS-rebinding protection), Host check when bound
 * to loopback, and the bearer token. Call `.listen(port, host)` on the result.
 */
export function createMcpHttpServer(options: McpHttpServerOptions): Server {
  const expected = digest(options.token);
  const loopbackOnly = LOOPBACK_HOSTS.has(options.host);
  const origins = new Set(options.allowedOrigins);

  const server = createServer((req, res) => {
    const started = performance.now();
    const requestId = acceptRequestId(req.headers['x-request-id']);
    res.setHeader('x-request-id', requestId);
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('cache-control', 'no-store');
    res.on('finish', () => {
      options.logger.info('request', {
        request_id: requestId,
        method: req.method,
        path: pathOf(req),
        status: res.statusCode,
        duration_ms: Math.round(performance.now() - started),
      });
    });
    route(req, res).catch((err: unknown) => {
      options.logger.error('request failed', { request_id: requestId, err });
      if (!res.headersSent) sendJson(res, 500, rpcError(-32603, 'Internal error'));
      else res.end();
    });
  });

  async function route(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const path = pathOf(req);
    if (path === '/healthz' && req.method === 'GET') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }
    if (path !== '/mcp') {
      sendJson(res, 404, { error: 'not found' });
      return;
    }
    const origin = req.headers.origin;
    if (origin !== undefined && !origins.has(origin)) {
      sendJson(res, 403, rpcError(-32000, 'Forbidden: origin not allowed'));
      return;
    }
    if (loopbackOnly && !LOOPBACK_HOSTS.has(hostnameOf(req.headers.host))) {
      sendJson(res, 403, rpcError(-32000, 'Forbidden: host not allowed'));
      return;
    }
    if (!authorised(req.headers.authorization, expected)) {
      res.setHeader('www-authenticate', 'Bearer');
      sendJson(res, 401, rpcError(-32001, 'Unauthorized'));
      return;
    }
    if (req.method !== 'POST') {
      // Stateless server: no GET stream to resume and no session to DELETE.
      res.setHeader('allow', 'POST');
      sendJson(res, 405, rpcError(-32000, 'Method not allowed'));
      return;
    }
    const body = await readJson(req);
    if (body.kind === 'too-large') {
      sendJson(res, 413, rpcError(-32600, 'Request body too large'));
      return;
    }
    if (body.kind === 'invalid') {
      sendJson(res, 400, rpcError(-32700, 'Parse error'));
      return;
    }
    const mcp = options.createMcpServer();
    const transport = new StreamableHTTPServerTransport({ enableJsonResponse: true }); // no sessionIdGenerator: stateless
    res.on('close', () => {
      void transport.close();
      void mcp.close();
    });
    await mcp.connect(transport);
    await transport.handleRequest(req, res, body.value);
  }

  // Contract timeouts: headers 5s, whole request 15s, idle keep-alive 60s.
  server.headersTimeout = 5_000;
  server.requestTimeout = 15_000;
  server.keepAliveTimeout = 60_000;
  return server;
}

/** Constant-time comparison of the bearer token (hashing first makes the lengths equal). */
function authorised(header: string | undefined, expected: Buffer): boolean {
  const match = /^Bearer (\S+)$/.exec(header ?? '');
  if (!match?.[1]) return false;
  return timingSafeEqual(digest(match[1]), expected);
}

function digest(value: string): Buffer {
  return createHash('sha256').update(value).digest();
}

type Body = { kind: 'ok'; value: unknown } | { kind: 'invalid' } | { kind: 'too-large' };

async function readJson(req: IncomingMessage): Promise<Body> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) return { kind: 'too-large' };
    chunks.push(chunk);
  }
  try {
    return { kind: 'ok', value: JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown };
  } catch {
    return { kind: 'invalid' };
  }
}

function pathOf(req: IncomingMessage): string {
  return (req.url ?? '/').split('?')[0] ?? '/';
}

function hostnameOf(host: string | undefined): string {
  if (!host) return '';
  if (host.startsWith('[')) return host.slice(0, host.indexOf(']') + 1);
  return host.split(':')[0] ?? '';
}

function acceptRequestId(header: string | string[] | undefined): string {
  return typeof header === 'string' && /^[A-Za-z0-9._-]{1,128}$/.test(header)
    ? header
    : randomUUID();
}

function rpcError(code: number, message: string) {
  return { jsonrpc: '2.0', error: { code, message }, id: null };
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
}
