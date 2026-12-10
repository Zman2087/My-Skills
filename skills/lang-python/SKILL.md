---
name: lang-python
description: Use when writing, reviewing or testing Python code. House Python style on top of eng-standards: uv projects, typing, FastAPI/pydantic, database access, logging, testing, ruff/mypy and security tooling.
---

# Python house style
Template: `new-app` → `python-service`. Contract: `eng-standards`. Security: `secure-code`.

- **Toolchain:** current stable CPython via `uv` (`uv python install`), `pyproject.toml` (PEP 621) + committed `uv.lock`; `uv sync`, `uv run`, `uvx` for tools. Never `pip install` into a system Python; never unpinned `requirements.txt`.
- **Layout** (the `python-service` template): `src/<package>/` (src layout) with `main.py` (wiring), feature packages (`notes/` with `domain.py`, `service.py`, `repository.py` Protocol; no FastAPI or psycopg imports), `http/` (app factory, routes, schemas, problem handlers), `postgres/` (repository implementations, pool), `config.py`. `tests/` with fakes and one test module per layer. No `utils.py`/`helpers.py`/`common/`.
- **Naming (PEP 8):** `snake_case` functions, variables and modules; `PascalCase` classes; `UPPER_SNAKE_CASE` constants; `_leading_underscore` for internal; no single-letter names outside comprehensions and short loops; never shadow builtins (`id`, `list`, `type`).
- **Docs (PEP 257):** a docstring on every public module, class and function, Google style (`Args:`, `Returns:`, `Raises:`, and an `Example:` doctest when useful); type hints carry the types so docstrings don't repeat them. Functions under ~40 lines, ≤ 4 parameters (keyword-only `*` after the first one or two).
- **Style:** `ruff format` + `ruff check` (rules: E, F, I, B, UP, S, SIM, RUF, PL), full type hints, `mypy --strict` (or pyright strict) clean. `dataclasses(frozen=True, slots=True)` or pydantic models for data, `Protocol` for ports, `Enum`/`Literal` over magic strings, f-strings, `pathlib`.
- **Errors:** domain exceptions (`NotFoundError(DomainError)`) raised in the service, mapped to problem+json in one exception handler. Never bare `except:`; `except Exception` only at the boundary, and logged.
- **Web:** FastAPI with pydantic v2 request/response models (`extra="forbid"`), dependency injection for services, the lifespan handler for pools, problem+json handlers replacing the defaults, docs disabled in prod.
- **Config:** pydantic-settings, env only, validated at import of the app factory.
- **DB:** psycopg 3 with a `ConnectionPool`; `%s` placeholders only; `row_factory=class_row(...)`; explicit transactions (`with conn.transaction():`).
- **Logging:** stdlib `logging` with a JSON formatter and a request-id `contextvar`; no `print`.
- **Performance:** profile first (`py-spy`, `cProfile`, `memray` for memory); comprehensions and generators over manual append loops; vectorise numeric work (NumPy/pandas/polars) instead of Python loops; stream or chunk large files and query results (`cursor.stream()`, `itertools.batched`) rather than loading them whole.
- **Async:** use it only end to end (async framework + async driver); never block the event loop (`run_in_threadpool` for CPU or sync I/O).
- **Tests:** pytest, fixtures over setup methods, `pytest.mark.parametrize`, httpx `TestClient`/`AsyncClient`, fakes for repositories, testcontainers for Postgres, `pytest --cov --cov-fail-under=80`.
- **Security:** `pip-audit` + `bandit` clean; `secrets` module; `yaml.safe_load`; `subprocess.run([...])` without `shell=True`; no `pickle` on untrusted data.
