import type { Note } from '../domain.ts';
import type { Cursor, NoteChanges, NotesRepository } from '../repository.ts';

/** In-memory NotesRepository for unit and HTTP tests. Same ordering rules as the Postgres one. */
export class MemoryNotesRepository implements NotesRepository {
  readonly notes = new Map<string, Note>();

  insert(note: Note): Promise<void> {
    this.notes.set(note.id, note);
    return Promise.resolve();
  }

  findById(id: string): Promise<Note | undefined> {
    return Promise.resolve(this.notes.get(id));
  }

  list(limit: number, after?: Cursor): Promise<Note[]> {
    const sorted = [...this.notes.values()].sort(compareNewestFirst);
    const start = after ? sorted.filter((n) => compareNewestFirst(n, after) > 0) : sorted;
    return Promise.resolve(start.slice(0, limit));
  }

  update(id: string, changes: NoteChanges): Promise<Note | undefined> {
    const current = this.notes.get(id);
    if (!current) return Promise.resolve(undefined);
    const updated: Note = { ...current, ...changes };
    this.notes.set(id, updated);
    return Promise.resolve(updated);
  }

  delete(id: string): Promise<boolean> {
    return Promise.resolve(this.notes.delete(id));
  }
}

function compareNewestFirst(a: Cursor, b: Cursor): number {
  const byTime = b.createdAt.getTime() - a.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}
