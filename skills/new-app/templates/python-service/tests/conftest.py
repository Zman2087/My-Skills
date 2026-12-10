from __future__ import annotations

import logging
from collections.abc import Iterator

import pytest


@pytest.fixture
def anyio_backend() -> str:
    """Async tests run on asyncio via the anyio pytest plugin (ships with FastAPI's anyio)."""
    return "asyncio"


@pytest.fixture(autouse=True)
def _restore_root_logger() -> Iterator[None]:
    """Entry points call configure_logging(); keep that from leaking between tests."""
    root = logging.getLogger()
    handlers, level = root.handlers[:], root.level
    yield
    root.handlers[:] = handlers
    root.setLevel(level)
