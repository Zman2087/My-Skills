import { decodeCursor, encodeCursor } from './cursor.ts';
import {
  LIMIT_DEFAULT,
  LIMIT_MAX,
  NotFoundError,
  ValidationError,
  validateFields,
  type Note,
  type NoteInput,
  type NotePatch,
  type Page,
} from './domain.ts';
import { uuidv7 } from './ids.ts';
import type { NotesRepository } from './repository.ts';

export interface ServiceDeps {
  /** Clock; injected so tests are deterministic. */
  now?: () => Date;
  newId?: (now: Date) => string;
}

/** Truncate to milliseconds so stored timestamps round-trip exactly through JS Dates and cursors. */
const toMillis = (d: Date) => new Date(Math.floor(d.getTime()));

export class NotesService {
  readonly #repo: NotesRepository;
  readonly #now: () => Date;
  readonly #newId: (now: Date) => string;

  constructor(repo: NotesRepository, deps: ServiceDeps = {}) {
    this.#repo = repo;
    this.#now = deps.now ?? (() => new Date());
    this.#newId = deps.newId ?? ((now) => uuidv7(now.getTime()));
  }

  async create(input: NoteInput): Promise<Note> {
    const errors = validateFields(input);
    if (errors.length > 0) throw new ValidationError(errors);
    const now = toMillis(this.#now());
    const note: Note = {
      id: this.#newId(now),
      title: input.title,
      body: input.body ?? '',
      createdAt: now,
      updatedAt: now,
    };
    await this.#repo.insert(note);
    return note;
  }

  async get(id: string): Promise<Note> {
    const note = await this.#repo.findById(id);
    if (!note) throw new NotFoundError(id);
    return note;
  }

  async list(limit: number = LIMIT_DEFAULT, cursor?: string): Promise<Page> {
    if (!Number.isInteger(limit) || limit < 1 || limit > LIMIT_MAX) {
      throw new ValidationError([
        { field: 'limit', message: `must be between 1 and ${LIMIT_MAX}` },
      ]);
    }
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const rows = await this.#repo.list(limit + 1, after);
    const items = rows.slice(0, limit);
    const last = items.at(-1);
    const nextCursor =
      rows.length > limit && last ? encodeCursor({ createdAt: last.createdAt, id: last.id }) : null;
    return { items, nextCursor };
  }

  async update(id: string, patch: NotePatch): Promise<Note> {
    if (patch.title === undefined && patch.body === undefined) {
      throw new ValidationError([
        { field: '(body)', message: 'provide at least one of title, body' },
      ]);
    }
    const errors = validateFields(patch);
    if (errors.length > 0) throw new ValidationError(errors);
    const current = await this.get(id);
    const updated = await this.#repo.update(id, {
      title: patch.title ?? current.title,
      body: patch.body ?? current.body,
      updatedAt: toMillis(this.#now()),
    });
    if (!updated) throw new NotFoundError(id);
    return updated;
  }

  async delete(id: string): Promise<void> {
    if (!(await this.#repo.delete(id))) throw new NotFoundError(id);
  }
}
