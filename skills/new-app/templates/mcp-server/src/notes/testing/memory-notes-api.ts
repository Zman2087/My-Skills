import { randomUUID } from 'node:crypto';
import {
  BODY_MAX,
  LIMIT_DEFAULT,
  NotFoundError,
  TITLE_MAX,
  ValidationError,
  type FieldError,
  type Note,
  type NoteInput,
  type NotePage,
  type NotePatch,
  type NotesApi,
} from '../domain.ts';

/** In-memory NotesApi for tests: same validation, ordering (newest first) and cursor shape as the service. */
export class MemoryNotesApi implements NotesApi {
  readonly notes = new Map<string, Note>();
  private clock = Date.parse('2026-01-01T00:00:00.000Z');

  list(options: { limit?: number | undefined; cursor?: string | undefined }): Promise<NotePage> {
    const limit = options.limit ?? LIMIT_DEFAULT;
    const sorted = [...this.notes.values()].reverse(); // insertion order = creation order
    const afterId = options.cursor
      ? Buffer.from(options.cursor, 'base64url').toString()
      : undefined;
    const start = afterId ? sorted.findIndex((n) => n.id === afterId) + 1 : 0;
    if (afterId && start === 0) {
      return Promise.reject(new ValidationError('cursor is invalid'));
    }
    const items = sorted.slice(start, start + limit);
    const last = items.at(-1);
    const hasMore = start + limit < sorted.length;
    return Promise.resolve({
      items,
      next_cursor: hasMore && last ? Buffer.from(last.id).toString('base64url') : null,
    });
  }

  get(id: string): Promise<Note> {
    const note = this.notes.get(id);
    return note ? Promise.resolve(note) : Promise.reject(new NotFoundError(id));
  }

  create(input: NoteInput): Promise<Note> {
    const errors = validate(input);
    if (errors.length > 0) return Promise.reject(new ValidationError('validation failed', errors));
    const now = this.tick();
    const note: Note = {
      id: randomUUID(),
      title: input.title,
      body: input.body ?? '',
      created_at: now,
      updated_at: now,
    };
    this.notes.set(note.id, note);
    return Promise.resolve(note);
  }

  update(id: string, patch: NotePatch): Promise<Note> {
    const current = this.notes.get(id);
    if (!current) return Promise.reject(new NotFoundError(id));
    const errors = validate(patch);
    if (errors.length > 0) return Promise.reject(new ValidationError('validation failed', errors));
    const updated: Note = {
      ...current,
      ...(patch.title === undefined ? {} : { title: patch.title }),
      ...(patch.body === undefined ? {} : { body: patch.body }),
      updated_at: this.tick(),
    };
    this.notes.set(id, updated);
    return Promise.resolve(updated);
  }

  delete(id: string): Promise<void> {
    return this.notes.delete(id) ? Promise.resolve() : Promise.reject(new NotFoundError(id));
  }

  private tick(): string {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }
}

function validate(fields: NotePatch): FieldError[] {
  const errors: FieldError[] = [];
  if (fields.title?.trim() === '') errors.push({ field: 'title', message: 'must not be blank' });
  if ((fields.title?.length ?? 0) > TITLE_MAX)
    errors.push({ field: 'title', message: `must be at most ${TITLE_MAX} characters` });
  if ((fields.body?.length ?? 0) > BODY_MAX)
    errors.push({ field: 'body', message: `must be at most ${BODY_MAX} characters` });
  return errors;
}
