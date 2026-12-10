import type { Note, NoteDraft, NotePage } from '../domain/note';
import type { NotesRepository } from '../data/notes-repository';

/** In-memory repository for tests and storybook-style previews. Pages of `pageSize`, newest first. */
export class FakeNotesRepository implements NotesRepository {
  notes: Note[] = [];
  /** Set to make the next call fail with this error. */
  failWith: Error | null = null;
  private seq = 0;

  constructor(private readonly pageSize = 20) {}

  seed(count: number): this {
    for (let i = 0; i < count; i++) this.add({ title: `Note ${i + 1}`, body: `Body ${i + 1}` });
    return this;
  }

  list({ cursor }: { cursor?: string | null } = {}): Promise<NotePage> {
    const failure = this.takeFailure();
    if (failure) return Promise.reject(failure);
    const start = cursor ? Number(cursor) : 0;
    const items = this.notes.slice(start, start + this.pageSize);
    const next = start + this.pageSize;
    return Promise.resolve({ items, nextCursor: next < this.notes.length ? String(next) : null });
  }

  create(draft: NoteDraft): Promise<Note> {
    const failure = this.takeFailure();
    if (failure) return Promise.reject(failure);
    return Promise.resolve(this.add(draft));
  }

  private add(draft: NoteDraft): Note {
    this.seq += 1;
    const at = new Date(Date.UTC(2026, 0, 1, 0, 0, this.seq));
    const note: Note = { id: `note-${this.seq}`, ...draft, createdAt: at, updatedAt: at };
    this.notes.unshift(note);
    return note;
  }

  private takeFailure(): Error | null {
    const failure = this.failWith;
    this.failWith = null;
    return failure;
  }
}
