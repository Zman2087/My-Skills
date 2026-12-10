import { createHttpClient } from '@/core/api/http-client';
import { fakeResponse } from '@/test/fake-response';

import { createNotesApi } from './notes-api';

const wireNote = {
  id: '01960000-0000-7000-8000-000000000001',
  title: 'Groceries',
  body: 'Milk',
  created_at: '2026-01-02T03:04:05Z',
  updated_at: '2026-01-02T03:04:05Z',
};

function setup(response: Response) {
  const fetchImpl = jest.fn().mockResolvedValue(response);
  const api = createNotesApi(createHttpClient({ baseUrl: 'https://api.example.com', fetchImpl }));
  return { api, fetchImpl };
}

describe('notes API repository', () => {
  it('lists a page and maps it to the domain', async () => {
    const { api, fetchImpl } = setup(fakeResponse(200, { items: [wireNote], next_cursor: 'abc' }));

    const page = await api.list({ cursor: 'xyz', limit: 5 });

    expect((fetchImpl.mock.calls as [string, RequestInit][])[0]?.[0]).toBe(
      'https://api.example.com/v1/notes?limit=5&cursor=xyz',
    );
    expect(page.nextCursor).toBe('abc');
    expect(page.items[0]).toEqual({
      id: wireNote.id,
      title: 'Groceries',
      body: 'Milk',
      createdAt: new Date('2026-01-02T03:04:05Z'),
      updatedAt: new Date('2026-01-02T03:04:05Z'),
    });
  });

  it('asks for 20 notes by default', async () => {
    const { api, fetchImpl } = setup(fakeResponse(200, { items: [], next_cursor: null }));
    await api.list();
    expect((fetchImpl.mock.calls as [string, RequestInit][])[0]?.[0]).toBe(
      'https://api.example.com/v1/notes?limit=20',
    );
  });

  it('creates a note with POST', async () => {
    const { api, fetchImpl } = setup(fakeResponse(201, wireNote));
    const note = await api.create({ title: 'Groceries', body: 'Milk' });
    const [, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ title: 'Groceries', body: 'Milk' });
    expect(note.title).toBe('Groceries');
  });
});
