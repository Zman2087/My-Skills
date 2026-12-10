"""Composition root: read config, wire the layers, run the HTTP server.

python -m {{APP_SNAKE}}.main
"""

from __future__ import annotations

import sys
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from functools import partial

import uvicorn
from fastapi import FastAPI

from .config import ConfigError, Settings, load_settings
from .http.app import create_app
from .http.deps import Dependencies
from .logs import configure_logging
from .notes.service import NotesService
from .postgres.notes_repository import PostgresNotesRepository
from .postgres.pool import create_pool, ping

# Inside a container the server must listen on every interface; the port mapping or the
# orchestrator decides what is actually reachable.
LISTEN_HOST = "0.0.0.0"  # noqa: S104  # nosec B104
IDLE_TIMEOUT_S = 60
SHUTDOWN_DRAIN_S = 10
POOL_CLOSE_TIMEOUT_S = 10.0
MAX_HEADER_BYTES = 16 * 1024


@asynccontextmanager
async def postgres_dependencies(settings: Settings) -> AsyncIterator[Dependencies]:
    pool = create_pool(settings.database_url.get_secret_value())
    # Don't block startup on the database: /readyz reports when it becomes reachable.
    await pool.open(wait=False)
    try:
        yield Dependencies(
            notes=NotesService(PostgresNotesRepository(pool)),
            ready=partial(ping, pool),
        )
    finally:
        await pool.close(timeout=POOL_CLOSE_TIMEOUT_S)


def build_app(settings: Settings) -> FastAPI:
    return create_app(settings, partial(postgres_dependencies, settings))


def main() -> int:
    try:
        settings = load_settings()
    except ConfigError as exc:
        sys.stderr.write(f"{exc}\n")
        return 2
    configure_logging(settings.log_level)
    config = uvicorn.Config(
        build_app(settings),
        host=LISTEN_HOST,
        port=settings.port,
        lifespan="on",
        log_config=None,  # our JSON logging is already configured
        access_log=False,  # AccessLogMiddleware writes the access log
        server_header=False,
        proxy_headers=False,
        timeout_keep_alive=IDLE_TIMEOUT_S,
        timeout_graceful_shutdown=SHUTDOWN_DRAIN_S,
        h11_max_incomplete_event_size=MAX_HEADER_BYTES,
    )
    # uvicorn handles SIGTERM/SIGINT: stop accepting, drain for up to 10s, then run the
    # lifespan shutdown, which closes the pool.
    uvicorn.Server(config).run()
    return 0


if __name__ == "__main__":
    sys.exit(main())
