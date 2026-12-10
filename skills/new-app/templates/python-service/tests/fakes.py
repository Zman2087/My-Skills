"""Test doubles: an in-memory repository and a controllable clock."""

from __future__ import annotations

import itertools
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

from {{APP_SNAKE}}.http.deps import Dependencies, DependenciesFactory
from {{APP_SNAKE}}.notes.domain import Cursor, Note
from {{APP_SNAKE}}.notes.service import NotesService


class InMemoryNotesRepository:
    def __init__(self) -> None:
        self.notes: dict[str, Note] = {}

    async def insert(self, note: Note) -> None:
        self.notes[note.id] = note

    async def get(self, note_id: str) -> Note | None:
        return self.notes.get(note_id)

    async def list_page(self, limit: int, after: Cursor | None) -> list[Note]:
        ordered = sorted(self.notes.values(), key=lambda n: (n.created_at, n.id), reverse=True)
        if after is not None:
            ordered = [n for n in ordered if (n.created_at, n.id) < (after.created_at, after.id)]
        return ordered[:limit]

    async def update(self, note: Note) -> bool:
        if note.id not in self.notes:
            return False
        self.notes[note.id] = note
        return True

    async def delete(self, note_id: str) -> bool:
        return self.notes.pop(note_id, None) is not None


class StepClock:
    """Each call returns a time one second after the previous one."""

    def __init__(self, start: datetime | None = None) -> None:
        self._now = start or datetime(2026, 1, 1, tzinfo=UTC)

    def __call__(self) -> datetime:
        self._now += timedelta(seconds=1)
        return self._now


def sequential_ids() -> Callable[[], str]:
    counter = itertools.count(1)
    return lambda: f"00000000-0000-7000-8000-{next(counter):012d}"


def make_service(repo: InMemoryNotesRepository | None = None) -> NotesService:
    return NotesService(
        repo or InMemoryNotesRepository(), clock=StepClock(), id_factory=sequential_ids()
    )


def fake_dependencies(
    service: NotesService, ready: Callable[[], Awaitable[bool]]
) -> DependenciesFactory:
    @asynccontextmanager
    async def factory() -> AsyncIterator[Dependencies]:
        yield Dependencies(notes=service, ready=ready)

    return factory
