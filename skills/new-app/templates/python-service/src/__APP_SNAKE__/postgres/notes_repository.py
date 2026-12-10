"""NotesRepository on PostgreSQL. Parameterised SQL only; returns domain types, not rows."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from ..notes.domain import Cursor, Note
from .pool import Pool

type NoteRow = tuple[uuid.UUID, str, str, datetime, datetime]


def _to_note(row: NoteRow) -> Note:
    note_id, title, body, created_at, updated_at = row
    return Note(
        id=str(note_id),
        title=title,
        body=body,
        created_at=created_at.astimezone(UTC),
        updated_at=updated_at.astimezone(UTC),
    )


class PostgresNotesRepository:
    def __init__(self, pool: Pool) -> None:
        self._pool = pool

    async def insert(self, note: Note) -> None:
        async with self._pool.connection() as conn:
            await conn.execute(
                "INSERT INTO notes (id, title, body, created_at, updated_at)"
                " VALUES (%s, %s, %s, %s, %s)",
                (uuid.UUID(note.id), note.title, note.body, note.created_at, note.updated_at),
            )

    async def get(self, note_id: str) -> Note | None:
        async with self._pool.connection() as conn:
            cur = await conn.execute(
                "SELECT id, title, body, created_at, updated_at FROM notes WHERE id = %s",
                (uuid.UUID(note_id),),
            )
            row = await cur.fetchone()
        return _to_note(row) if row else None

    async def list_page(self, limit: int, after: Cursor | None) -> list[Note]:
        async with self._pool.connection() as conn:
            if after is None:
                cur = await conn.execute(
                    "SELECT id, title, body, created_at, updated_at FROM notes"
                    " ORDER BY created_at DESC, id DESC LIMIT %s",
                    (limit,),
                )
            else:
                cur = await conn.execute(
                    "SELECT id, title, body, created_at, updated_at FROM notes"
                    " WHERE (created_at, id) < (%s, %s)"
                    " ORDER BY created_at DESC, id DESC LIMIT %s",
                    (after.created_at, uuid.UUID(after.id), limit),
                )
            rows = await cur.fetchall()
        return [_to_note(row) for row in rows]

    async def update(self, note: Note) -> bool:
        async with self._pool.connection() as conn:
            cur = await conn.execute(
                "UPDATE notes SET title = %s, body = %s, updated_at = %s WHERE id = %s",
                (note.title, note.body, note.updated_at, uuid.UUID(note.id)),
            )
            return cur.rowcount == 1

    async def delete(self, note_id: str) -> bool:
        async with self._pool.connection() as conn:
            cur = await conn.execute("DELETE FROM notes WHERE id = %s", (uuid.UUID(note_id),))
            return cur.rowcount == 1
