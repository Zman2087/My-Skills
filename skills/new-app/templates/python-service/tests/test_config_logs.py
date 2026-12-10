"""Config validation and the JSON log format."""

from __future__ import annotations

import json
import logging
import sys

import pytest

from {{APP_SNAKE}}.config import ConfigError, load_settings
from {{APP_SNAKE}}.logs import JsonFormatter, configure_logging, request_id_var

GOOD_URL = "postgresql://user:pw@localhost:5432/db"


@pytest.fixture(autouse=True)
def clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in ("PORT", "LOG_LEVEL", "APP_ENV", "DATABASE_URL", "VERSION", "GIT_COMMIT"):
        monkeypatch.delenv(name, raising=False)


def test_defaults(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", GOOD_URL)
    settings = load_settings()
    assert (settings.port, settings.log_level, settings.app_env) == (8080, "info", "dev")
    assert (settings.version, settings.git_commit) == ("0.0.0-dev", "unknown")
    assert GOOD_URL not in repr(settings)  # the URL holds a password: never printed


def test_reads_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for name, value in {
        "DATABASE_URL": GOOD_URL,
        "PORT": "9000",
        "LOG_LEVEL": "DEBUG",
        "APP_ENV": "prod",
        "VERSION": "2.0.0",
        "GIT_COMMIT": "deadbeef",
    }.items():
        monkeypatch.setenv(name, value)
    settings = load_settings()
    assert (settings.port, settings.log_level, settings.app_env) == (9000, "debug", "prod")
    assert (settings.version, settings.git_commit) == ("2.0.0", "deadbeef")


@pytest.mark.parametrize(
    ("env", "mentions"),
    [
        ({}, "DATABASE_URL"),
        ({"DATABASE_URL": "mysql://x"}, "DATABASE_URL"),
        ({"DATABASE_URL": GOOD_URL, "PORT": "0"}, "PORT"),
        ({"DATABASE_URL": GOOD_URL, "APP_ENV": "staging"}, "APP_ENV"),
        ({"DATABASE_URL": GOOD_URL, "LOG_LEVEL": "loud"}, "LOG_LEVEL"),
    ],
)
def test_invalid_config_fails_fast(
    monkeypatch: pytest.MonkeyPatch, env: dict[str, str], mentions: str
) -> None:
    for name, value in env.items():
        monkeypatch.setenv(name, value)
    with pytest.raises(ConfigError, match=mentions) as excinfo:
        load_settings()
    assert "mysql://x" not in str(excinfo.value)


def test_json_formatter_fields() -> None:
    record = logging.LogRecord("access", logging.INFO, __file__, 1, "request", None, None)
    record.status = 201
    token = request_id_var.set("rid-1")
    try:
        line = json.loads(JsonFormatter().format(record))
    finally:
        request_id_var.reset(token)
    assert line["msg"] == "request"
    assert line["level"] == "info"
    assert line["request_id"] == "rid-1"
    assert line["status"] == 201
    assert line["ts"].endswith("Z")


def _fail() -> None:
    raise ValueError("boom")


def test_json_formatter_includes_exception() -> None:
    try:
        _fail()
    except ValueError:
        record = logging.LogRecord("x", logging.ERROR, __file__, 1, "failed", None, sys.exc_info())
    line = json.loads(JsonFormatter().format(record))
    assert "ValueError: boom" in line["exc"]
    assert "request_id" not in line


def test_configure_logging_writes_json_to_stdout(capsys: pytest.CaptureFixture[str]) -> None:
    configure_logging("info")
    logging.getLogger("uvicorn.error").info("started")
    assert json.loads(capsys.readouterr().out.strip())["msg"] == "started"
