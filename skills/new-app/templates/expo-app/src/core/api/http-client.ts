import { z } from 'zod';

import { ApiError, type Problem } from './api-error';

const DEFAULT_TIMEOUT_MS = 10_000;

const problemSchema = z.object({
  type: z.string().default('about:blank'),
  title: z.string(),
  status: z.number().int(),
  detail: z.string().optional(),
  instance: z.string().optional(),
  errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
});

type Fetch = (input: string, init?: RequestInit) => Promise<Response>;

/** Options for {@link createHttpClient}. */
export interface HttpClientOptions {
  baseUrl: string;
  /** Returns the bearer token, or null when signed out. Read from secure storage, never from the bundle. */
  getToken?: () => Promise<string | null>;
  fetchImpl?: Fetch;
  timeoutMs?: number;
}

/** A thin JSON client: timeouts, bearer auth, problem+json errors. Features build typed repositories on it. */
export interface HttpClient {
  /**
   * Sends a request and parses the JSON response with `schema` (responses are untrusted input).
   * @throws ApiError for non-2xx responses, network failures and timeouts (status 0).
   */
  request<T>(
    path: string,
    schema: z.ZodType<T>,
    init?: { method?: string; body?: unknown },
  ): Promise<T>;
  /** Like `request`, for responses without a body (204). */
  send(path: string, init: { method: string; body?: unknown }): Promise<void>;
}

const networkError = (detail: string): ApiError =>
  new ApiError({ type: 'about:blank', title: 'Network error', status: 0, detail });

async function toApiError(res: Response): Promise<ApiError> {
  const requestId = res.headers.get('x-request-id') ?? undefined;
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }
  const parsed = problemSchema.safeParse(body);
  if (parsed.success) return new ApiError(parsed.data as Problem, requestId);
  return new ApiError(
    {
      type: 'about:blank',
      title: 'Request failed',
      status: res.status,
      detail: `The server answered ${res.status}.`,
    },
    requestId,
  );
}

/** Creates the app's one HTTP client. */
export function createHttpClient(options: HttpClientOptions): HttpClient {
  const root = options.baseUrl.replace(/\/+$/, '');
  const fetchImpl = options.fetchImpl ?? ((input, init) => fetch(input, init));
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function call(
    path: string,
    init: { method?: string; body?: unknown } = {},
  ): Promise<Response> {
    const token = options.getToken ? await options.getToken() : null;
    const headers: Record<string, string> = {
      accept: 'application/json, application/problem+json',
    };
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, timeoutMs);
    let res: Response;
    try {
      res = await fetchImpl(root + path, {
        method: init.method ?? 'GET',
        headers,
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        signal: controller.signal,
      });
    } catch {
      throw networkError(
        controller.signal.aborted
          ? 'The server took too long to answer. Try again.'
          : 'Could not reach the server. Check your connection and try again.',
      );
    } finally {
      clearTimeout(timer);
    }
    if (!res.ok) throw await toApiError(res);
    return res;
  }

  return {
    async request(path, schema, init) {
      const res = await call(path, init);
      const parsed = schema.safeParse(await res.json());
      if (!parsed.success) {
        throw new ApiError(
          {
            type: 'about:blank',
            title: 'Unexpected response',
            status: 502,
            detail: 'The server sent data this version of the app does not understand.',
          },
          res.headers.get('x-request-id') ?? undefined,
        );
      }
      return parsed.data;
    },
    async send(path, init) {
      await call(path, init);
    },
  };
}
