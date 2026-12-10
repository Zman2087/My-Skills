"""Repository + migrations against a real PostgreSQL (Testcontainers).

Skipped automatically, with a clear message, when Docker is not available.
"""

from __future__ import annotations

import gc
import warnings
from collections.abc import AsyncIterator, Iterator
from dataclasses import replace
from datetime import UTC, datetime, timedelta
from pathlib import Path

import psycopg
import pytest

from {{APP_SNAKE}} import migrate
from {{APP_SNAKE}}.notes.domain import Cursor, Note
from {{APP_SNAKE}}.postgres.notes_repository import PostgresNotesRepository
from {{APP_SNAKE}}.postgres.pool import Pool, create_pool, ping

pytestmark = [pytest.mark.integration, pytest.mark.anyio]

POSTGRES_IMAGE = "postgres:17-alpine"
MIGRATIONS = Path(__file__).resolve().parent.parent / "migrations"


def _ping_docker() -> bool:
    # Any failure (no SDK config, no daemon, no socket) means "no usable Docker".
    try:
        import docker  # noqa: PLC0415

        client = docker.from_env()
    except Exception:  # noqa: BLE001
        return False
    try:
        return bool(client.ping())
    except Exception:  # noqa: BLE001
        return False
    finally:
        client.close()


def _docker_available() -> bool:
    available = _ping_docker()
    if not available:
        # The Docker SDK leaks its socket when the daemon is unreachable; finalise it here,
        # quietly, instead of letting a ResourceWarning fail an unrelated test later.
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", ResourceWarning)
            gc.collect()
    return available


@pytest.fixture(scope="module")
def database_url() -> Iterator[str]:
    if not _docker_available():
        pytest.skip("Docker is not available: skipping PostgreSQL integration tests")
    from testcontainers.community.postgres import PostgresContainer  # noqa: PLC0415

    with PostgresContainer(POSTGRES_IMAGE, driver=None) as pg:
        url: str = pg.get_connection_url()
        migrate.run(url, "up", MIGRATIONS)
        yield url


@pytest.fixture
async def pool(database_url: str) -> AsyncIterator[Pool]:
    pool = create_pool(database_url, max_size=2)
    await pool.open(wait=True)
    async with pool.connection() as conn:
        await conn.execute("TRUNCATE notes")
    try:
        yield pool
    finally:
        await pool.close()


def make_note(n: int, at: datetime) -> Note:
    return Note(
        id=f"00000000-0000-7000-8000-{n:012d}",
        title=f"note {n}",
        body="body",
        created_at=at,
        updated_at=at,
    )


T0 = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)


async def test_crud_round_trip(pool: Pool) -> None:
    repo = PostgresNotesRepository(pool)
    note = make_note(1, T0)
    await repo.insert(note)
    assert await repo.get(note.id) == note

    changed = replace(note, title="changed", updated_at=T0 + timedelta(minutes=1))
    assert await repo.update(changed) is True
    assert await repo.get(note.id) == changed

    assert await repo.delete(note.id) is True
    assert await repo.get(note.id) is None
    assert await repo.delete(note.id) is False
    assert await repo.update(changed) is False


async def test_list_page_keyset_order_and_ties(pool: Pool) -> None:
    repo = PostgresNotesRepository(pool)
    # Two notes share a timestamp: the id breaks the tie.
    notes = [make_note(1, T0), make_note(2, T0), make_note(3, T0 + timedelta(seconds=1))]
    for note in notes:
        await repo.insert(note)
    first = await repo.list_page(2, None)
    assert [n.id for n in first] == [notes[2].id, notes[1].id]
    after = Cursor(created_at=first[-1].created_at, id=first[-1].id)
    rest = await repo.list_page(2, after)
    assert [n.id for n in rest] == [notes[0].id]


async def test_check_constraints_back_up_validation(pool: Pool) -> None:
    repo = PostgresNotesRepository(pool)
    with pytest.raises(psycopg.errors.CheckViolation):
        await repo.insert(replace(make_note(9, T0), title=""))


async def test_ping(pool: Pool) -> None:
    assert await ping(pool) is True


def test_migrations_are_tracked_and_reversible(database_url: str) -> None:
    with psycopg.connect(database_url, autocommit=True) as conn:
        assert migrate.up(conn, migrate.discover(MIGRATIONS)) == []  # already applied
        assert migrate.down(conn, migrate.discover(MIGRATIONS)) == "0001_create_notes"
        exists = conn.execute("SELECT to_regclass('notes')").fetchone()
        assert exists == (None,)
        assert migrate.up(conn, migrate.discover(MIGRATIONS)) == ["0001_create_notes"]
        index = conn.execute("SELECT to_regclass('ix_notes_created_at_id')").fetchone()
        assert index is not None
        assert index[0] is not None
