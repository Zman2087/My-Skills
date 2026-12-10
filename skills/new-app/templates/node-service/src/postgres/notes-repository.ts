import type pg from 'pg';
import type { Note } from '../notes/domain.ts';
import type { Cursor, NoteChanges, NotesRepository } from '../notes/repository.ts';

interface NoteRow {
  id: string;
  title: string;
  body: string;
  created_at: Date;
  updated_at: Date;
}

const COLUMNS = 'id, title, body, created_at, updated_at';

const toNote = (r: NoteRow): Note => ({
  id: r.id,
  title: r.title,
  body: r.body,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** NotesRepository on PostgreSQL. Parameterised SQL only. */
export class PostgresNotesRepository implements NotesRepository {
  readonly #pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.#pool = pool;
  }

  async insert(note: Note): Promise<void> {
    await this.#pool.query(
      'INSERT INTO notes (id, title, body, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)',
      [note.id, note.title, note.body, note.createdAt, note.updatedAt],
    );
  }

  async findById(id: string): Promise<Note | undefined> {
    const { rows } = await this.#pool.query<NoteRow>(`SELECT ${COLUMNS} FROM notes WHERE id = $1`, [
      id,
    ]);
    return rows[0] ? toNote(rows[0]) : undefined;
  }

  async list(limit: number, after?: Cursor): Promise<Note[]> {
    const { rows } = after
      ? await this.#pool.query<NoteRow>(
          `SELECT ${COLUMNS} FROM notes WHERE (created_at, id) < ($1, $2)
           ORDER BY created_at DESC, id DESC LIMIT $3`,
          [after.createdAt, after.id, limit],
        )
      : await this.#pool.query<NoteRow>(
          `SELECT ${COLUMNS} FROM notes ORDER BY created_at DESC, id DESC LIMIT $1`,
          [limit],
        );
    return rows.map(toNote);
  }

  async update(id: string, changes: NoteChanges): Promise<Note | undefined> {
    const { rows } = await this.#pool.query<NoteRow>(
      `UPDATE notes SET title = $2, body = $3, updated_at = $4 WHERE id = $1 RETURNING ${COLUMNS}`,
      [id, changes.title, changes.body, changes.updatedAt],
    );
    return rows[0] ? toNote(rows[0]) : undefined;
  }

  async delete(id: string): Promise<boolean> {
    const { rowCount } = await this.#pool.query('DELETE FROM notes WHERE id = $1', [id]);
    return (rowCount ?? 0) > 0;
  }
}
