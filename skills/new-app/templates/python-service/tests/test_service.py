"""Service layer: business rules against an in-memory repository."""

from __future__ import annotations

import pytest

from {{APP_SNAKE}}.notes.domain import (
    BODY_MAX,
    TITLE_MAX,
    Cursor,
    InvalidCursorError,
    NewNote,
    Note,
    NoteNotFoundError,
    NotePatch,
    NoteValidationError,
)
from {{APP_SNAKE}}.notes.service import NotesService
from tests.fakes import InMemoryNotesRepository, make_service

pytestmark = pytest.mark.anyio

MISSING_ID = "00000000-0000-7000-8000-999999999999"


async def test_create_sets_id_and_timestamps() -> None:
    service = make_service()
    note = await service.create(NewNote(title="Groceries", body="milk"))
    assert note.id == "00000000-0000-7000-8000-000000000001"
    assert note.created_at == note.updated_at
    assert note.created_at.tzinfo is not None
    assert await service.get(note.id) == note


async def test_default_id_is_uuid7() -> None:
    note = await NotesService(InMemoryNotesRepository()).create(NewNote(title="t"))
    assert note.id[14] == "7"


@pytest.mark.parametrize(
    ("title", "body", "field"),
    [
        ("", "", "title"),
        ("   ", "", "title"),
        ("x" * (TITLE_MAX + 1), "", "title"),
        ("ok", "x" * (BODY_MAX + 1), "body"),
    ],
)
async def test_create_rejects_invalid_fields(title: str, body: str, field: str) -> None:
    with pytest.raises(NoteValidationError) as excinfo:
        await make_service().create(NewNote(title=title, body=body))
    assert [e.field for e in excinfo.value.errors] == [field]


async def test_create_accepts_limits() -> None:
    note = await make_service().create(NewNote(title="x" * TITLE_MAX, body="y" * BODY_MAX))
    assert len(note.title) == TITLE_MAX


@pytest.mark.parametrize("note_id", [MISSING_ID, "not-a-uuid"])
async def test_get_missing_raises_not_found(note_id: str) -> None:
    with pytest.raises(NoteNotFoundError):
        await make_service().get(note_id)


async def test_update_changes_only_given_fields() -> None:
    service = make_service()
    note = await service.create(NewNote(title="a", body="b"))
    updated = await service.update(note.id, NotePatch(body="new body"))
    assert (updated.title, updated.body) == ("a", "new body")
    assert updated.updated_at > note.updated_at
    assert updated.created_at == note.created_at


async def test_update_with_empty_patch_is_a_no_op() -> None:
    service = make_service()
    note = await service.create(NewNote(title="a"))
    assert await service.update(note.id, NotePatch()) == note


async def test_update_validates_and_finds() -> None:
    service = make_service()
    note = await service.create(NewNote(title="a"))
    with pytest.raises(NoteValidationError):
        await service.update(note.id, NotePatch(title=" "))
    with pytest.raises(NoteNotFoundError):
        await service.update(MISSING_ID, NotePatch(title="b"))


async def test_update_raises_not_found_when_deleted_concurrently() -> None:
    class VanishingRepository(InMemoryNotesRepository):
        async def update(self, note: Note) -> bool:
            return False

    service = make_service(VanishingRepository())
    note = await service.create(NewNote(title="a"))
    with pytest.raises(NoteNotFoundError):
        await service.update(note.id, NotePatch(title="b"))


async def test_delete() -> None:
    service = make_service()
    note = await service.create(NewNote(title="a"))
    await service.delete(note.id)
    with pytest.raises(NoteNotFoundError):
        await service.delete(note.id)
    with pytest.raises(NoteNotFoundError):
        await service.delete("not-a-uuid")


async def test_list_paginates_newest_first_with_cursor_round_trip() -> None:
    service = make_service()
    created = [await service.create(NewNote(title=f"n{i}")) for i in range(5)]
    newest_first = [n.id for n in reversed(created)]

    seen: list[str] = []
    cursor: str | None = None
    pages = 0
    while True:
        page = await service.list(limit=2, cursor=cursor)
        seen += [n.id for n in page.items]
        pages += 1
        if page.next_cursor is None:
            break
        decoded = Cursor.decode(page.next_cursor)
        assert decoded.id == page.items[-1].id
        assert Cursor.decode(decoded.encode()) == decoded
        cursor = page.next_cursor
    assert seen == newest_first
    assert pages == 3


async def test_list_exact_page_has_no_next_cursor() -> None:
    service = make_service()
    for i in range(2):
        await service.create(NewNote(title=f"n{i}"))
    page = await service.list(limit=2)
    assert len(page.items) == 2
    assert page.next_cursor is None


@pytest.mark.parametrize("limit", [0, 101])
async def test_list_rejects_bad_limit(limit: int) -> None:
    with pytest.raises(NoteValidationError):
        await make_service().list(limit=limit)


@pytest.mark.parametrize(
    "cursor",
    [
        "!!!",
        "bm90IGpzb24",  # "not json"
        # {"c":"2026-01-01T00:00:00","i":"<uuid>"}: a naive time
        "eyJjIjoiMjAyNi0wMS0wMVQwMDowMDowMCIsImkiOiIwMDAwMDAwMC0wMDAwLTcwMDAtODAwMC0wMDAw"
        "MDAwMDAwMDEifQ",
        "eyJjIjoibm9wZSIsImkiOiJub3BlIn0",  # {"c":"nope","i":"nope"}
        "x" * 300,
    ],
)
async def test_list_rejects_bad_cursor(cursor: str) -> None:
    with pytest.raises(InvalidCursorError):
        await make_service().list(cursor=cursor)
