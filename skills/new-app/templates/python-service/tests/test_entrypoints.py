"""Entry points and the migration runner's file handling (no database needed)."""

from __future__ import annotations

from pathlib import Path

import pytest

from {{APP_SNAKE}} import main as main_module
from {{APP_SNAKE}} import migrate
from {{APP_SNAKE}}.postgres.pool import create_pool, ping

pytestmark = pytest.mark.anyio


@pytest.fixture
def no_database_url(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)


@pytest.mark.usefixtures("no_database_url")
def test_main_fails_fast_without_config(capsys: pytest.CaptureFixture[str]) -> None:
    assert main_module.main() == 2
    assert "DATABASE_URL" in capsys.readouterr().err


@pytest.mark.usefixtures("no_database_url")
def test_migrate_fails_fast_without_config(capsys: pytest.CaptureFixture[str]) -> None:
    assert migrate.main(["up"]) == 2
    assert "DATABASE_URL" in capsys.readouterr().err


def test_discover_pairs_up_and_down_files(tmp_path: Path) -> None:
    for name in ("0002_b.up.sql", "0002_b.down.sql", "0001_a.up.sql", "0001_a.down.sql"):
        (tmp_path / name).write_text("SELECT 1;")
    assert [m.version for m in migrate.discover(tmp_path)] == ["0001_a", "0002_b"]


@pytest.mark.parametrize(
    ("files", "message"),
    [(["0001_a.up.sql"], "missing"), (["1_bad.up.sql", "1_bad.down.sql"], "unexpected")],
)
def test_discover_rejects_bad_layouts(tmp_path: Path, files: list[str], message: str) -> None:
    for name in files:
        (tmp_path / name).write_text("SELECT 1;")
    with pytest.raises(migrate.MigrationError, match=message):
        migrate.discover(tmp_path)


def test_repository_migrations_are_well_formed() -> None:
    migrations = migrate.discover(Path(__file__).resolve().parent.parent / "migrations")
    assert migrations[0].version == "0001_create_notes"


def test_migrate_reports_unreachable_database(monkeypatch: pytest.MonkeyPatch) -> None:
    # Port 9 (discard) on localhost: nothing listens there, so the connection is refused.
    monkeypatch.setenv("DATABASE_URL", "postgresql://u:p@127.0.0.1:9/db?connect_timeout=1")
    assert migrate.main(["status"]) == 1


async def test_ping_is_false_when_database_unreachable() -> None:
    pool = create_pool("postgresql://u:p@127.0.0.1:9/db", min_size=0, max_size=1)
    await pool.open(wait=False)
    try:
        assert await ping(pool, within_s=0.5) is False
    finally:
        await pool.close()
