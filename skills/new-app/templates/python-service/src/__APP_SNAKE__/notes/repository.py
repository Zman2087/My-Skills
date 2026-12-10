"""The storage port the service depends on. Implementations live in other packages (postgres/)."""

from __future__ import annotations

from typing import Protocol

from .domain import Cursor, Note


class NotesRepository(Protocol):
    async def insert(self, note: Note) -> None:
        """Store a new note."""
        ...

    async def get(self, note_id: str) -> Note | None:
        """Return the note, or None when it does not exist."""
        ...

    async def list_page(self, limit: int, after: Cursor | None) -> list[Note]:
        """Return up to `limit` notes, newest first, strictly after `after` when given."""
        ...

    async def update(self, note: Note) -> bool:
        """Overwrite title, body and updated_at; False when the note does not exist."""
        ...

    async def delete(self, note_id: str) -> bool:
        """Delete the note; False when it did not exist."""
        ...
