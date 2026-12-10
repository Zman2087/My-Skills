import { z } from 'zod';

import { fakeResponse } from '@/test/fake-response';

import { ApiError } from './api-error';
import { createHttpClient } from './http-client';

const okSchema = z.object({ ok: z.boolean() });

describe('createHttpClient', () => {
  it('joins the base URL, sends JSON and the bearer token', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(fakeResponse(200, { ok: true }));
    const http = createHttpClient({
      baseUrl: 'https://api.example.com/',
      getToken: () => Promise.resolve('t0ken'),
      fetchImpl,
    });

    await expect(
      http.request('/v1/x', okSchema, { method: 'POST', body: { a: 1 } }),
    ).resolves.toEqual({
      ok: true,
    });

    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.example.com/v1/x');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toMatchObject({
      authorization: 'Bearer t0ken',
      'content-type': 'application/json',
    });
  });

  it('sends no authorization header when signed out', async () => {
    const fetchImpl = jest.fn().mockResolvedValue(fakeResponse(200, { ok: true }));
    const http = createHttpClient({
      baseUrl: 'https://a.example',
      getToken: () => Promise.resolve(null),
      fetchImpl,
    });
    await http.request('/v1/x', okSchema);
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(init.headers).not.toHaveProperty('authorization');
  });

  it('turns problem+json into an ApiError with field errors and the request ID', async () => {
    const problem = {
      type: 'https://example.com/problems/validation-error',
      title: 'Validation failed',
      status: 422,
      errors: [{ field: 'title', message: 'is required' }],
    };
    const http = createHttpClient({
      baseUrl: 'https://a.example',
      fetchImpl: () => Promise.resolve(fakeResponse(422, problem, { 'X-Request-ID': 'req-1' })),
    });

    const error = await http.request('/v1/x', okSchema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(422);
    expect(apiError.fieldErrors).toEqual({ title: 'is required' });
    expect(apiError.requestId).toBe('req-1');
    expect(apiError.isRetryable).toBe(false);
  });

  it('maps a non-problem error body to a generic ApiError', async () => {
    const http = createHttpClient({
      baseUrl: 'https://a.example',
      fetchImpl: () => Promise.resolve(fakeResponse(503)),
    });
    const error = (await http
      .send('/v1/x', { method: 'DELETE' })
      .catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(503);
    expect(error.isRetryable).toBe(true);
  });

  it('reports network failures as status 0', async () => {
    const http = createHttpClient({
      baseUrl: 'https://a.example',
      fetchImpl: () => Promise.reject(new TypeError('Network request failed')),
    });
    const error = (await http.request('/v1/x', okSchema).catch((e: unknown) => e)) as ApiError;
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/Could not reach the server/);
  });

  it('times out slow requests', async () => {
    jest.useFakeTimers();
    const fetchImpl = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new Error('aborted'));
        });
      });
    const http = createHttpClient({ baseUrl: 'https://a.example', fetchImpl, timeoutMs: 50 });
    const pending = http.request('/v1/x', okSchema).catch((e: unknown) => e);
    jest.advanceTimersByTime(60);
    const error = (await pending) as ApiError;
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/too long/);
    jest.useRealTimers();
  });

  it('rejects responses that do not match the schema', async () => {
    const http = createHttpClient({
      baseUrl: 'https://a.example',
      fetchImpl: () => Promise.resolve(fakeResponse(200, { ok: 'yes' })),
    });
    const error = (await http.request('/v1/x', okSchema).catch((e: unknown) => e)) as ApiError;
    expect(error.problem.title).toBe('Unexpected response');
  });
});
