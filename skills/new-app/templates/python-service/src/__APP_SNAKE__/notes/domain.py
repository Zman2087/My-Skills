"""Domain types and errors for notes. No framework or database imports here."""

from __future__ import annotations

import base64
import binascii
import json
import uuid
from dataclasses import dataclass, field
from datetime import datetime

TITLE_MAX = 200
BODY_MAX = 10_000
LIMIT_DEFAULT = 20
LIMIT_MAX = 100
CURSOR_MAX_LENGTH = 256


@dataclass(frozen=True, slots=True)
class Note:
    id: str
    title: str
    body: str
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class NewNote:
    title: str
    body: str = ""


@dataclass(frozen=True, slots=True)
class NotePatch:
    """A partial update: `None` means "leave unchanged"."""

    title: str | None = None
    body: str | None = None


@dataclass(frozen=True, slots=True)
class Cursor:
    """Position after the last item of a page, in (created_at DESC, id DESC) order."""

    created_at: datetime
    id: str

    def encode(self) -> str:
        raw = json.dumps({"c": self.created_at.isoformat(), "i": self.id}, separators=(",", ":"))
        return base64.urlsafe_b64encode(raw.encode()).decode().rstrip("=")

    @classmethod
    def decode(cls, token: str) -> Cursor:
        """Parse an opaque cursor; raises InvalidCursorError for anything we did not issue."""
        if len(token) > CURSOR_MAX_LENGTH:
            raise InvalidCursorError
        try:
            raw = base64.urlsafe_b64decode(token + "=" * (-len(token) % 4))
            data = json.loads(raw)
            created_at = datetime.fromisoformat(data["c"])
            note_id = str(uuid.UUID(data["i"]))
        except (binascii.Error, ValueError, TypeError, KeyError) as exc:
            raise InvalidCursorError from exc
        if created_at.tzinfo is None:
            raise InvalidCursorError
        return cls(created_at=created_at, id=note_id)


@dataclass(frozen=True, slots=True)
class Page:
    items: list[Note]
    next_cursor: str | None


@dataclass(frozen=True, slots=True)
class FieldError:
    field: str
    message: str


class NotesError(Exception):
    """Base class for errors the service reports to callers."""


class NoteNotFoundError(NotesError):
    def __init__(self, note_id: str) -> None:
        super().__init__(f"note {note_id} not found")
        self.note_id = note_id


class InvalidCursorError(NotesError):
    def __init__(self) -> None:
        super().__init__("cursor is invalid")


@dataclass
class NoteValidationError(NotesError):
    errors: list[FieldError] = field(default_factory=list)

    def __post_init__(self) -> None:
        super().__init__("; ".join(f"{e.field}: {e.message}" for e in self.errors))
