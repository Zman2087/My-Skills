"""Handlers: parse input, call one service method, map the result. No SQL, no business rules."""

from __future__ import annotations

from typing import Annotated, cast

from fastapi import APIRouter, Depends, Path, Query, Request, Response, status
from fastapi.responses import JSONResponse

from ..config import Settings
from ..notes.domain import CURSOR_MAX_LENGTH, LIMIT_DEFAULT, LIMIT_MAX, NewNote, NotePatch
from ..notes.service import NotesService
from .deps import Dependencies
from .problems import problem
from .schemas import NoteCreate, NoteOut, NotesPage, NoteUpdate, Status, VersionInfo

NoteId = Annotated[str, Path(max_length=64)]


def _deps(request: Request) -> Dependencies:
    return cast(Dependencies, request.app.state.deps)


def get_notes(request: Request) -> NotesService:
    return _deps(request).notes


def get_settings(request: Request) -> Settings:
    return cast(Settings, request.app.state.settings)


Notes = Annotated[NotesService, Depends(get_notes)]

ops = APIRouter(tags=["ops"])
notes = APIRouter(prefix="/v1/notes", tags=["notes"])


@ops.get("/healthz")
async def healthz() -> Status:
    return Status(status="ok")


@ops.get("/readyz", response_model=Status, responses={503: {"description": "Not ready"}})
async def readyz(request: Request) -> Status | JSONResponse:
    if await _deps(request).ready():
        return Status(status="ok")
    return problem(503, "A dependency is not reachable.", request.url.path)


@ops.get("/version")
async def version(settings: Annotated[Settings, Depends(get_settings)]) -> VersionInfo:
    return VersionInfo(version=settings.version, commit=settings.git_commit)


@notes.get("")
async def list_notes(
    service: Notes,
    limit: Annotated[int, Query(ge=1, le=LIMIT_MAX)] = LIMIT_DEFAULT,
    cursor: Annotated[str | None, Query(max_length=CURSOR_MAX_LENGTH)] = None,
) -> NotesPage:
    page = await service.list(limit=limit, cursor=cursor)
    return NotesPage(items=[NoteOut.from_note(n) for n in page.items], next_cursor=page.next_cursor)


@notes.post("", status_code=status.HTTP_201_CREATED)
async def create_note(body: NoteCreate, service: Notes, response: Response) -> NoteOut:
    note = await service.create(NewNote(title=body.title, body=body.body))
    response.headers["Location"] = f"/v1/notes/{note.id}"
    return NoteOut.from_note(note)


@notes.get("/{note_id}")
async def get_note(note_id: NoteId, service: Notes) -> NoteOut:
    return NoteOut.from_note(await service.get(note_id))


@notes.patch("/{note_id}")
async def update_note(note_id: NoteId, body: NoteUpdate, service: Notes) -> NoteOut:
    note = await service.update(note_id, NotePatch(title=body.title, body=body.body))
    return NoteOut.from_note(note)


@notes.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(note_id: NoteId, service: Notes) -> Response:
    await service.delete(note_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
