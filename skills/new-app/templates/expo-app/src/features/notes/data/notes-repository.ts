import type { Note, NoteDraft, NotePage } from '../domain/note';

/** What the notes screens need from storage. The UI depends on this, never on HTTP. */
export interface NotesRepository {
  /** Newest first. Pass the previous page's `nextCursor` to continue. */
  list(options?: { cursor?: string | null; limit?: number }): Promise<NotePage>;
  create(draft: NoteDraft): Promise<Note>;
}
