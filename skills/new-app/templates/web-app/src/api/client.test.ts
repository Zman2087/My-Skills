import { describe, expect, it, vi } from 'vitest';
import { ApiError, createNotesApi } from './client.ts';

const note = {
  id: '01890a5d-ac96-774b-bcce-b302099a8057',
  title: 'T',
  body: '',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
};

function jsonResponse(body: unknown, status = 200, type = 'application/json') {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': type } });
}

function setup(response: Response | Error) {
  const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(() =>
    response instanceof Error ? Promise.reject(response) : Promise.resolve(response),
  );
  return { api: createNotesApi('https://api.example.com/', fetchMock), fetchMock };
}

describe('createNotesApi', () => {
  it('lists with limit and cursor', async () => {
    const { api, fetchMock } = setup(jsonResponse({ items: [note], next_cursor: 'abc' }));
    const page = await api.list({ limit: 5, cursor: 'c+/=' });
    expect(page).toEqual({ items: [note], next_cursor: 'abc' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.example.com/v1/notes?limit=5&cursor=c%2B%2F%3D');
    expect(init?.headers).toEqual({ accept: 'application/json, application/problem+json' });
  });

  it('uses the same origin by default', async () => {
    const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({ items: [], next_cursor: null })));
    await createNotesApi(undefined, fetchMock).list();
    expect(fetchMock).toHaveBeenCalledWith('/v1/notes?limit=20', expect.anything());
  });

  it('creates with a JSON body', async () => {
    const { api, fetchMock } = setup(jsonResponse(note, 201));
    await expect(api.create({ title: 'T', body: '' })).resolves.toEqual(note);
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.method).toBe('POST');
    expect(init?.body).toBe('{"title":"T","body":""}');
    expect(init?.headers).toMatchObject({ 'content-type': 'application/json' });
  });

  it('updates and deletes by encoded id', async () => {
    const { api, fetchMock } = setup(jsonResponse(note));
    await api.update('a/b', { title: 'x' });
    expect(fetchMock.mock.calls[0]?.[0]).toBe('https://api.example.com/v1/notes/a%2Fb');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('PATCH');

    const del = setup(new Response(null, { status: 204 }));
    await expect(del.api.remove('id-1')).resolves.toBeUndefined();
    expect(del.fetchMock.mock.calls[0]?.[1]?.method).toBe('DELETE');
  });

  it('turns problem+json into ApiError with field errors', async () => {
    const problem = {
      type: 'https://example.com/problems/validation-error',
      title: 'Unprocessable Entity',
      status: 422,
      detail: 'The request contains invalid fields.',
      errors: [
        { field: 'title', message: 'is required' },
        { field: 'title', message: 'second message ignored' },
      ],
    };
    const { api } = setup(jsonResponse(problem, 422, 'application/problem+json'));
    const err = await api.create({ title: '', body: '' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    const apiErr = err as ApiError;
    expect(apiErr.status).toBe(422);
    expect(apiErr.message).toBe('The request contains invalid fields.');
    expect(apiErr.fieldErrors).toEqual({ title: 'is required' });
  });

  it('falls back to the title when a problem has no detail, and drops malformed errors', async () => {
    const { api } = setup(
      jsonResponse(
        { title: 'Not Found', status: 404, errors: 'nope' },
        404,
        'application/problem+json',
      ),
    );
    const err = (await api.list().catch((e: unknown) => e)) as ApiError;
    expect(err.message).toBe('Not Found');
    expect(err.problem.type).toBe('about:blank');
    expect(err.fieldErrors).toEqual({});
  });

  it('handles non-JSON error bodies', async () => {
    const { api } = setup(
      new Response('<html>bad gateway</html>', { status: 502, statusText: 'Bad Gateway' }),
    );
    const err = (await api.list().catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(502);
    expect(err.message).toBe('The server answered 502.');
  });

  it('reports network failures as status 0', async () => {
    const { api } = setup(new TypeError('Failed to fetch'));
    const err = (await api.list().catch((e: unknown) => e)) as ApiError;
    expect(err.status).toBe(0);
    expect(err.problem.title).toBe('Network error');
  });
});
