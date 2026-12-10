import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  NotFoundError,
  NotesApiError,
  ValidationError,
  type Note,
  type NoteInput,
  type NotePage,
  type NotePatch,
  type NotesApi,
} from './domain.ts';

export const DEFAULT_TIMEOUT_MS = 5_000;
/** Largest response body we read (a full page of 100 maximum-size notes is about 1 MiB). */
export const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

const noteSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});
const pageSchema = z.object({ items: z.array(noteSchema), next_cursor: z.string().nullable() });
const problemSchema = z.object({
  title: z.string().optional(),
  detail: z.string().optional(),
  errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
});

export interface HttpNotesApiOptions {
  /** Base URL of the notes service, e.g. http://localhost:8080 (a path prefix is kept). */
  baseUrl: string;
  /** Sent as `Authorization: Bearer <token>` when set. Never logged or put in error messages. */
  token?: string | undefined;
  timeoutMs?: number;
}

/** NotesApi over HTTP: the `/v1/notes` endpoints of the notes service, with problem+json mapped to typed errors. */
export class HttpNotesApi implements NotesApi {
  private readonly base: string;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;

  constructor(options: HttpNotesApiOptions) {
    this.base = options.baseUrl.replace(/\/+$/, '');
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async list(options: {
    limit?: number | undefined;
    cursor?: string | undefined;
  }): Promise<NotePage> {
    const query = new URLSearchParams();
    if (options.limit !== undefined) query.set('limit', String(options.limit));
    if (options.cursor !== undefined) query.set('cursor', options.cursor);
    const qs = query.size > 0 ? `?${query.toString()}` : '';
    const body = await this.request('GET', `/v1/notes${qs}`);
    return this.parse(pageSchema, body);
  }

  async get(id: string): Promise<Note> {
    return this.parse(noteSchema, await this.request('GET', notePath(id), undefined, id));
  }

  async create(input: NoteInput): Promise<Note> {
    return this.parse(noteSchema, await this.request('POST', '/v1/notes', input));
  }

  async update(id: string, patch: NotePatch): Promise<Note> {
    return this.parse(noteSchema, await this.request('PATCH', notePath(id), patch, id));
  }

  async delete(id: string): Promise<void> {
    await this.request('DELETE', notePath(id), undefined, id);
  }

  /** Sends one request and returns the parsed JSON body (undefined for 204), or throws a typed error. */
  private async request(
    method: string,
    path: string,
    payload?: unknown,
    id?: string,
  ): Promise<unknown> {
    const headers: Record<string, string> = {
      accept: 'application/json, application/problem+json',
      'x-request-id': randomUUID(),
    };
    if (payload !== undefined) headers['content-type'] = 'application/json';
    if (this.token) headers.authorization = `Bearer ${this.token}`;

    let response: Response;
    try {
      response = await fetch(this.base + path, {
        method,
        headers,
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
        // A redirect could forward the bearer token to another host: refuse it.
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'TimeoutError') {
        throw new NotesApiError('timeout', `notes API did not answer within ${this.timeoutMs} ms`);
      }
      throw new NotesApiError('unavailable', 'notes API is unreachable');
    }

    const text = await readBounded(response);
    const body: unknown = text === '' ? undefined : safeJson(text);
    if (response.ok) return body;
    throw toError(response.status, body, id);
  }

  private parse<T>(schema: z.ZodType<T>, body: unknown): T {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      throw new NotesApiError('unexpected', 'notes API returned an unexpected response shape');
    }
    return parsed.data;
  }
}

function notePath(id: string): string {
  return `/v1/notes/${encodeURIComponent(id)}`;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new NotesApiError('unexpected', 'notes API returned a body that is not JSON');
  }
}

/** Reads the body up to MAX_RESPONSE_BYTES, so a misbehaving upstream can't exhaust memory. */
async function readBounded(response: Response): Promise<string> {
  if (!response.body) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > MAX_RESPONSE_BYTES) {
      await response.body.cancel().catch(() => undefined);
      throw new NotesApiError('unexpected', 'notes API response is too large');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Maps an RFC 9457 problem response to the error the MCP layer understands. */
function toError(status: number, body: unknown, id: string | undefined): Error {
  const problem = problemSchema.safeParse(body);
  const detail = problem.success ? (problem.data.detail ?? problem.data.title) : undefined;
  if (status === 404 && id !== undefined) return new NotFoundError(id);
  if (status === 400 || status === 413 || status === 422) {
    const errors = problem.success ? (problem.data.errors ?? []) : [];
    return new ValidationError(detail ?? 'the notes API rejected the request', errors);
  }
  if (status === 401 || status === 403) {
    return new NotesApiError('auth', 'notes API rejected the credentials', status);
  }
  if (status >= 500) {
    return new NotesApiError('unavailable', `notes API failed with status ${status}`, status);
  }
  return new NotesApiError('unexpected', `notes API answered with status ${status}`, status);
}
