"""Connection pool with per-connection safety settings, and the readiness ping."""

from __future__ import annotations

import asyncio
import logging

import psycopg
from psycopg import AsyncConnection
from psycopg.rows import TupleRow
from psycopg_pool import AsyncConnectionPool

Pool = AsyncConnectionPool[AsyncConnection[TupleRow]]

STATEMENT_TIMEOUT_MS = 5_000
CONNECT_TIMEOUT_S = 5
READY_TIMEOUT_S = 2.0

log = logging.getLogger(__name__)


def create_pool(database_url: str, *, min_size: int = 1, max_size: int = 10) -> Pool:
    """Create (but do not open) the pool. Every connection runs in UTC with a 5s statement
    timeout, so one slow query cannot hold a connection forever."""
    return AsyncConnectionPool(
        conninfo=database_url,
        min_size=min_size,
        max_size=max_size,
        open=False,
        timeout=CONNECT_TIMEOUT_S,  # wait at most this long for a free connection
        name="{{APP_SNAKE}}",
        kwargs={
            "connect_timeout": CONNECT_TIMEOUT_S,
            "application_name": "{{APP_NAME}}",
            "options": f"-c statement_timeout={STATEMENT_TIMEOUT_MS} -c timezone=UTC",
        },
    )


async def ping(pool: Pool, within_s: float = READY_TIMEOUT_S) -> bool:
    """True when the database answers `SELECT 1` within `within_s` seconds."""
    try:
        async with asyncio.timeout(within_s), pool.connection(timeout=within_s) as conn:
            await conn.execute("SELECT 1")
    except (TimeoutError, psycopg.Error) as exc:
        log.warning("database not ready", extra={"error": type(exc).__name__})
        return False
    return True
