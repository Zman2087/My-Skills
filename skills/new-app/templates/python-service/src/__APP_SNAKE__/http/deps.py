"""What the HTTP layer needs from the outside world, provided by the composition root (main.py)."""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass

from ..notes.service import NotesService


@dataclass(frozen=True, slots=True)
class Dependencies:
    notes: NotesService
    # True when every dependency (the database) answers within the readiness budget.
    ready: Callable[[], Awaitable[bool]]


# Opened at startup, closed at shutdown (e.g. creates and closes the connection pool).
DependenciesFactory = Callable[[], AbstractAsyncContextManager[Dependencies]]
