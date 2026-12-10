import { z } from 'zod';

import type { HttpClient } from '@/core/api/http-client';

import type { Note } from '../domain/note';
import type { NotesRepository } from './notes-repository';

// The wire format from api/openapi.yaml (snake_case, RFC 3339 strings), mapped to the domain at this edge.
const noteSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    body: z.string(),
    created_at: z.iso.datetime({ offset: true }),
    updated_at: z.iso.datetime({ offset: true }),
  })
  .transform((n): Note => ({
    id: n.id,
    title: n.title,
    body: n.body,
    createdAt: new Date(n.created_at),
    updatedAt: new Date(n.updated_at),
  }));

const pageSchema = z
  .object({ items: z.array(noteSchema), next_cursor: z.string().nullable() })
  .transform((p) => ({ items: p.items, nextCursor: p.next_cursor }));

const DEFAULT_PAGE_SIZE = 20;

/** The notes repository backed by the notes API (`/v1/notes`). */
export function createNotesApi(http: HttpClient): NotesRepository {
  return {
    list({ cursor, limit = DEFAULT_PAGE_SIZE } = {}) {
      const params = new URLSearchParams({ limit: String(limit) });
      if (cursor) params.set('cursor', cursor);
      return http.request(`/v1/notes?${params.toString()}`, pageSchema);
    },
    create(draft) {
      return http.request('/v1/notes', noteSchema, { method: 'POST', body: draft });
    },
  };
}
