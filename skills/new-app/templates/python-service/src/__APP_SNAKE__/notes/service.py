"""Business rules for notes. Depends only on the NotesRepository protocol."""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import replace
from datetime import UTC, datetime

from .domain import (
    BODY_MAX,
    LIMIT_DEFAULT,
    LIMIT_MAX,
    TITLE_MAX,
    Cursor,
    FieldError,
    NewNote,
    Note,
    NoteNotFoundError,
    NotePatch,
    NoteValidationError,
    Page,
)
from .repository import NotesRepository

Clock = Callable[[], datetime]
IdFactory = Callable[[], str]


def utc_now() -> datetime:
    return datetime.now(UTC)


def new_id() -> str:
    return str(uuid.uuid7())


class NotesService:
    def __init__(
        self,
        repo: NotesRepository,
        *,
        clock: Clock = utc_now,
        id_factory: IdFactory = new_id,
    ) -> None:
        self._repo = repo
        self._clock = clock
        self._new_id = id_factory

    async def create(self, data: NewNote) -> Note:
        _raise_if_invalid(title=data.title, body=data.body)
        now = self._clock()
        note = Note(
            id=self._new_id(), title=data.title, body=data.body, created_at=now, updated_at=now
        )
        await self._repo.insert(note)
        return note

    async def get(self, note_id: str) -> Note:
        canonical = _canonical_id(note_id)
        note = await self._repo.get(canonical) if canonical else None
        if note is None:
            raise NoteNotFoundError(note_id)
        return note

    async def list(self, limit: int = LIMIT_DEFAULT, cursor: str | None = None) -> Page:
        if not 1 <= limit <= LIMIT_MAX:
            raise NoteValidationError([FieldError("limit", f"must be between 1 and {LIMIT_MAX}")])
        after = Cursor.decode(cursor) if cursor else None
        rows = await self._repo.list_page(limit + 1, after)
        items = rows[:limit]
        next_cursor = None
        if len(rows) > limit:
            last = items[-1]
            next_cursor = Cursor(created_at=last.created_at, id=last.id).encode()
        return Page(items=items, next_cursor=next_cursor)

    async def update(self, note_id: str, patch: NotePatch) -> Note:
        current = await self.get(note_id)
        if patch.title is None and patch.body is None:
            return current
        _raise_if_invalid(title=patch.title, body=patch.body)
        updated = replace(
            current,
            title=current.title if patch.title is None else patch.title,
            body=current.body if patch.body is None else patch.body,
            updated_at=self._clock(),
        )
        if not await self._repo.update(updated):
            raise NoteNotFoundError(note_id)
        return updated

    async def delete(self, note_id: str) -> None:
        canonical = _canonical_id(note_id)
        if not canonical or not await self._repo.delete(canonical):
            raise NoteNotFoundError(note_id)


def _canonical_id(note_id: str) -> str | None:
    """IDs are UUIDs; anything else cannot exist, so callers treat it as not found."""
    try:
        return str(uuid.UUID(note_id))
    except ValueError:
        return None


def _raise_if_invalid(*, title: str | None, body: str | None) -> None:
    errors: list[FieldError] = []
    if title is not None:
        if not title.strip():
            errors.append(FieldError("title", "must not be blank"))
        elif len(title) > TITLE_MAX:
            errors.append(FieldError("title", f"must be at most {TITLE_MAX} characters"))
    if body is not None and len(body) > BODY_MAX:
        errors.append(FieldError("body", f"must be at most {BODY_MAX} characters"))
    if errors:
        raise NoteValidationError(errors)
