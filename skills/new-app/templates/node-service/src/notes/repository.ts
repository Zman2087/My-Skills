import type { Note } from './domain.ts';

/** Position in the newest-first ordering: (created_at, id), both descending. */
export interface Cursor {
  readonly createdAt: Date;
  readonly id: string;
}

export interface NoteChanges {
  readonly title: string;
  readonly body: string;
  readonly updatedAt: Date;
}

/** Storage port for notes. The service depends on this interface; src/postgres implements it. */
export interface NotesRepository {
  insert(note: Note): Promise<void>;
  findById(id: string): Promise<Note | undefined>;
  /** Up to `limit` notes, newest first, strictly after `after` when given. */
  list(limit: number, after?: Cursor): Promise<Note[]>;
  /** Returns the updated note, or undefined when it no longer exists. */
  update(id: string, changes: NoteChanges): Promise<Note | undefined>;
  /** Returns false when there was nothing to delete. */
  delete(id: string): Promise<boolean>;
}
