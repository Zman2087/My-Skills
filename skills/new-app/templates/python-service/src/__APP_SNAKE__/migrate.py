"""A small, tracked SQL migration runner.

    python -m {{APP_SNAKE}}.migrate [up|down|status] [--dir migrations]

Applies `NNNN_name.up.sql` files in order, each in its own transaction, recording the version in
`schema_migrations`. `down` reverts the most recent migration with its `.down.sql`. An advisory
lock stops two runners (e.g. two deploys) from migrating at the same time.
"""

from __future__ import annotations

import argparse
import logging
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import psycopg

from .config import ConfigError, load_settings
from .logs import configure_logging

_FILE = re.compile(r"^(?P<version>\d{4}_[a-z0-9_]+)\.up\.sql$")
_LOCK_KEY = 7_204_131_001  # arbitrary, constant per application
_CONNECT_TIMEOUT_S = 10

log = logging.getLogger("migrate")


@dataclass(frozen=True, slots=True)
class Migration:
    version: str
    up: Path
    down: Path


class MigrationError(Exception):
    pass


def discover(directory: Path) -> list[Migration]:
    migrations = []
    for path in sorted(directory.glob("*.up.sql")):
        match = _FILE.match(path.name)
        if not match:
            raise MigrationError(f"unexpected migration file name: {path.name}")
        down = path.with_name(f"{match['version']}.down.sql")
        if not down.is_file():
            raise MigrationError(f"missing {down.name} for {path.name}")
        migrations.append(Migration(match["version"], path, down))
    return migrations


def _applied(conn: psycopg.Connection) -> list[str]:
    conn.execute(
        "CREATE TABLE IF NOT EXISTS schema_migrations ("
        " version text PRIMARY KEY,"
        " applied_at timestamptz NOT NULL DEFAULT now())"
    )
    rows = conn.execute("SELECT version FROM schema_migrations ORDER BY version").fetchall()
    return [row[0] for row in rows]


def up(conn: psycopg.Connection, migrations: list[Migration]) -> list[str]:
    done = set(_applied(conn))
    applied = []
    for migration in migrations:
        if migration.version in done:
            continue
        with conn.transaction():
            # Migration files are trusted, reviewed SQL from this repository, not user input.
            conn.execute(migration.up.read_bytes())
            conn.execute(
                "INSERT INTO schema_migrations (version) VALUES (%s)", (migration.version,)
            )
        log.info("applied migration", extra={"version": migration.version})
        applied.append(migration.version)
    return applied


def down(conn: psycopg.Connection, migrations: list[Migration]) -> str | None:
    done = _applied(conn)
    if not done:
        return None
    latest = done[-1]
    by_version = {m.version: m for m in migrations}
    if latest not in by_version:
        raise MigrationError(f"no migration files for applied version {latest}")
    with conn.transaction():
        conn.execute(by_version[latest].down.read_bytes())
        conn.execute("DELETE FROM schema_migrations WHERE version = %s", (latest,))
    log.info("reverted migration", extra={"version": latest})
    return latest


def run(database_url: str, command: str, directory: Path) -> None:
    migrations = discover(directory)
    with psycopg.connect(database_url, autocommit=True, connect_timeout=_CONNECT_TIMEOUT_S) as conn:
        conn.execute("SELECT pg_advisory_lock(%s)", (_LOCK_KEY,))
        try:
            if command == "up":
                applied = up(conn, migrations)
                log.info("migrations up to date", extra={"applied": len(applied)})
            elif command == "down":
                down(conn, migrations)
            else:
                done = set(_applied(conn))
                for m in migrations:
                    log.info(
                        "migration", extra={"version": m.version, "applied": m.version in done}
                    )
        finally:
            conn.execute("SELECT pg_advisory_unlock(%s)", (_LOCK_KEY,))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m {{APP_SNAKE}}.migrate")
    parser.add_argument("command", nargs="?", choices=["up", "down", "status"], default="up")
    parser.add_argument("--dir", type=Path, default=Path("migrations"))
    args = parser.parse_args(argv)
    try:
        settings = load_settings()
    except ConfigError as exc:
        sys.stderr.write(f"{exc}\n")
        return 2
    configure_logging(settings.log_level)
    try:
        run(settings.database_url.get_secret_value(), args.command, args.dir)
    except (MigrationError, psycopg.Error) as exc:
        log.error("migration failed", extra={"error": str(exc)})  # noqa: TRY400  # no traceback needed
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
