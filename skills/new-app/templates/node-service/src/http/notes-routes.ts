import type { FastifyPluginAsync } from 'fastify';
import type { NotesService } from '../notes/service.ts';
import { createNoteBody, idParam, listQuery, parseInput, patchNoteBody, toDto } from './schemas.ts';
import { NotFoundError } from '../notes/domain.ts';

/** /v1/notes handlers: parse and validate, call one service method, map the result. */
export function notesRoutes(service: NotesService): FastifyPluginAsync {
  const noteId = (params: unknown): string => {
    const parsed = idParam.safeParse(params);
    if (!parsed.success) {
      // A malformed id can't name an existing note.
      throw new NotFoundError(String((params as { id?: unknown }).id));
    }
    return parsed.data.id;
  };

  return (app) => {
    app.get('/notes', async (request) => {
      const q = parseInput(listQuery, request.query);
      const page = await service.list(q.limit, q.cursor);
      return { items: page.items.map(toDto), next_cursor: page.nextCursor };
    });

    app.post('/notes', async (request, reply) => {
      const input = parseInput(createNoteBody, request.body);
      const note = await service.create(input);
      return reply.code(201).header('location', `/v1/notes/${note.id}`).send(toDto(note));
    });

    app.get('/notes/:id', async (request) => toDto(await service.get(noteId(request.params))));

    app.patch('/notes/:id', async (request) => {
      const id = noteId(request.params);
      const patch = parseInput(patchNoteBody, request.body);
      return toDto(await service.update(id, patch));
    });

    app.delete('/notes/:id', async (request, reply) => {
      await service.delete(noteId(request.params));
      return reply.code(204).send();
    });

    return Promise.resolve();
  };
}
