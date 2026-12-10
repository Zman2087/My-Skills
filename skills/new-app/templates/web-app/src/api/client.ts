import type { FieldError, Note, NoteFields, NotePage, Problem } from './types.ts';

const TIMEOUT_MS = 10_000;

/** A failed API call. `problem` is the server's problem+json, or one synthesised for network errors. */
export class ApiError extends Error {
  override name = 'ApiError';
  readonly problem: Problem;

  constructor(problem: Problem) {
    super(problem.detail ?? problem.title);
    this.problem = problem;
  }

  get status(): number {
    return this.problem.status;
  }

  /** Field errors from a 422 response, keyed by field name. */
  get fieldErrors(): Partial<Record<string, string>> {
    const out: Partial<Record<string, string>> = {};
    for (const e of this.problem.errors ?? []) out[e.field] ??= e.message;
    return out;
  }
}

export interface NotesApi {
  list(options?: { limit?: number; cursor?: string | null }): Promise<NotePage>;
  create(fields: NoteFields): Promise<Note>;
  update(id: string, fields: Partial<NoteFields>): Promise<Note>;
  remove(id: string): Promise<void>;
}

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

function isProblem(value: unknown): value is Problem {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.title === 'string' && typeof v.status === 'number';
}

function isFieldErrors(value: unknown): value is FieldError[] {
  return (
    Array.isArray(value) &&
    value.every(
      (e: unknown) =>
        typeof e === 'object' &&
        e !== null &&
        typeof (e as Record<string, unknown>).field === 'string' &&
        typeof (e as Record<string, unknown>).message === 'string',
    )
  );
}

async function toApiError(res: Response): Promise<ApiError> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }
  if (isProblem(body)) {
    return new ApiError({
      type: typeof body.type === 'string' ? body.type : 'about:blank',
      title: body.title,
      status: body.status,
      ...(typeof body.detail === 'string' ? { detail: body.detail } : {}),
      ...(isFieldErrors(body.errors) ? { errors: body.errors } : {}),
    });
  }
  return new ApiError({
    type: 'about:blank',
    title: res.statusText || 'Request failed',
    status: res.status,
    detail: `The server answered ${res.status}.`,
  });
}

/**
 * Typed client for the notes API. `baseUrl` defaults to VITE_API_URL; empty means same origin.
 * Never put credentials in VITE_* variables: they are compiled into the public bundle.
 */
export function createNotesApi(
  baseUrl: string = import.meta.env.VITE_API_URL ?? '',
  fetchImpl: Fetch = (input, init) => fetch(input, init),
): NotesApi {
  const root = baseUrl.replace(/\/+$/, '');

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    let res: Response;
    try {
      res = await fetchImpl(root + path, {
        ...init,
        headers: {
          accept: 'application/json, application/problem+json',
          ...(init.body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        credentials: 'same-origin',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new ApiError({
        type: 'about:blank',
        title: 'Network error',
        status: 0,
        detail: 'Could not reach the server. Check your connection and try again.',
      });
    }
    if (!res.ok) throw await toApiError(res);
    return res;
  }

  const json = async <T>(path: string, init?: RequestInit): Promise<T> =>
    (await (await request(path, init)).json()) as T;
  const noteUrl = (id: string) => `/v1/notes/${encodeURIComponent(id)}`;

  return {
    list({ limit = 20, cursor } = {}) {
      const params = new URLSearchParams({ limit: String(limit) });
      if (cursor) params.set('cursor', cursor);
      return json<NotePage>(`/v1/notes?${params.toString()}`);
    },
    create(fields) {
      return json<Note>('/v1/notes', { method: 'POST', body: JSON.stringify(fields) });
    },
    update(id, fields) {
      return json<Note>(noteUrl(id), { method: 'PATCH', body: JSON.stringify(fields) });
    },
    async remove(id) {
      await request(noteUrl(id), { method: 'DELETE' });
    },
  };
}
