"""HTTP layer: every endpoint, problem+json shapes, middleware behaviour."""

from __future__ import annotations

import json
import logging
from collections.abc import Iterator

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from httpx2 import Response
from pydantic import SecretStr

from {{APP_SNAKE}}.config import Settings
from {{APP_SNAKE}}.http.app import create_app
from {{APP_SNAKE}}.http.middleware import MAX_BODY_BYTES
from {{APP_SNAKE}}.notes.domain import TITLE_MAX
from tests.fakes import fake_dependencies, make_service

PROBLEM = "application/problem+json"
MISSING = "/v1/notes/00000000-0000-7000-8000-999999999999"


def make_settings(**overrides: object) -> Settings:
    values: dict[str, object] = {
        "database_url": SecretStr("postgresql://user:pw@localhost:5432/db"),
        "app_env": "test",
        "version": "1.2.3",
        "git_commit": "abc123",
    }
    values.update(overrides)
    return Settings.model_validate(values)


class Readiness:
    def __init__(self) -> None:
        self.ok = True

    async def __call__(self) -> bool:
        return self.ok


@pytest.fixture
def readiness() -> Readiness:
    return Readiness()


@pytest.fixture
def app(readiness: Readiness) -> FastAPI:
    return create_app(make_settings(), fake_dependencies(make_service(), readiness))


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app, raise_server_exceptions=False) as c:
        yield c


def assert_problem(response: Response, status: int) -> dict[str, object]:
    assert response.status_code == status
    assert response.headers["content-type"] == PROBLEM
    body = response.json()
    assert body["status"] == status
    assert body["instance"] == response.request.url.path
    assert {"type", "title", "detail"} <= body.keys()
    assert isinstance(body, dict)
    return body


def create(client: TestClient, title: str = "Groceries", body: str = "milk") -> dict[str, str]:
    response = client.post("/v1/notes", json={"title": title, "body": body})
    assert response.status_code == 201, response.text
    data: dict[str, str] = response.json()
    return data


# ---------------------------------------------------------------- ops endpoints


def test_healthz(client: TestClient) -> None:
    response = client.get("/healthz")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readyz_ok_and_unavailable(client: TestClient, readiness: Readiness) -> None:
    assert client.get("/readyz").json() == {"status": "ok"}
    readiness.ok = False
    body = assert_problem(client.get("/readyz"), 503)
    assert body["type"] == "https://example.com/problems/service-unavailable"


def test_version(client: TestClient) -> None:
    assert client.get("/version").json() == {"version": "1.2.3", "commit": "abc123"}


# ---------------------------------------------------------------- notes CRUD


def test_create_returns_201_location_and_note(client: TestClient) -> None:
    response = client.post("/v1/notes", json={"title": "Groceries", "body": "milk"})
    assert response.status_code == 201
    note = response.json()
    assert response.headers["location"] == f"/v1/notes/{note['id']}"
    assert note["title"] == "Groceries"
    assert note["body"] == "milk"
    assert note["created_at"].endswith("Z")
    assert note["created_at"] == note["updated_at"]


def test_create_body_defaults_to_empty(client: TestClient) -> None:
    response = client.post("/v1/notes", json={"title": "t"})
    assert response.json()["body"] == ""


def test_get(client: TestClient) -> None:
    note = create(client)
    response = client.get(f"/v1/notes/{note['id']}")
    assert response.status_code == 200
    assert response.json() == note


@pytest.mark.parametrize("path", [MISSING, "/v1/notes/not-a-uuid"])
def test_get_missing_is_404_problem(client: TestClient, path: str) -> None:
    body = assert_problem(client.get(path), 404)
    assert body["type"] == "https://example.com/problems/not-found"


def test_list_paginates_with_cursor(client: TestClient) -> None:
    ids = [create(client, title=f"n{i}")["id"] for i in range(3)]
    first = client.get("/v1/notes", params={"limit": 2}).json()
    assert [n["id"] for n in first["items"]] == ids[::-1][:2]
    assert first["next_cursor"]
    second = client.get("/v1/notes", params={"limit": 2, "cursor": first["next_cursor"]}).json()
    assert [n["id"] for n in second["items"]] == ids[::-1][2:]
    assert second["next_cursor"] is None


def test_list_empty(client: TestClient) -> None:
    assert client.get("/v1/notes").json() == {"items": [], "next_cursor": None}


@pytest.mark.parametrize(
    ("params", "field"),
    [({"limit": 0}, "limit"), ({"limit": 101}, "limit"), ({"cursor": "garbage!"}, "cursor")],
)
def test_list_rejects_bad_query(
    client: TestClient, params: dict[str, str | int], field: str
) -> None:
    body = assert_problem(client.get("/v1/notes", params=params), 422)
    assert [e["field"] for e in body["errors"]] == [field]  # type: ignore[attr-defined]


def test_patch_updates_given_fields(client: TestClient) -> None:
    note = create(client)
    response = client.patch(f"/v1/notes/{note['id']}", json={"title": "Shopping"})
    assert response.status_code == 200
    updated = response.json()
    assert (updated["title"], updated["body"]) == ("Shopping", "milk")
    assert updated["updated_at"] > note["updated_at"]


@pytest.mark.parametrize(
    ("payload", "field"),
    [
        ({"title": None}, "title"),
        ({"title": ""}, "title"),
        ({"title": "   "}, "title"),
        ({"body": 5}, "body"),
        ({"colour": "red"}, "colour"),
    ],
)
def test_patch_validation(client: TestClient, payload: dict[str, object], field: str) -> None:
    note = create(client)
    body = assert_problem(client.patch(f"/v1/notes/{note['id']}", json=payload), 422)
    assert [e["field"] for e in body["errors"]] == [field]  # type: ignore[attr-defined]


def test_patch_missing_is_404(client: TestClient) -> None:
    assert_problem(client.patch(MISSING, json={"title": "x"}), 404)


def test_delete(client: TestClient) -> None:
    note = create(client)
    response = client.delete(f"/v1/notes/{note['id']}")
    assert response.status_code == 204
    assert response.content == b""
    assert_problem(client.delete(f"/v1/notes/{note['id']}"), 404)


# ---------------------------------------------------------------- errors


@pytest.mark.parametrize(
    ("payload", "fields"),
    [
        ({}, ["title"]),
        ({"title": "x" * (TITLE_MAX + 1)}, ["title"]),
        ({"title": 123}, ["title"]),
        ({"title": "ok", "extra": 1}, ["extra"]),
        ({"title": "", "body": None}, ["title", "body"]),
    ],
)
def test_create_validation_is_422_problem(
    client: TestClient, payload: dict[str, object], fields: list[str]
) -> None:
    body = assert_problem(client.post("/v1/notes", json=payload), 422)
    assert body["type"] == "https://example.com/problems/validation-error"
    errors = body["errors"]
    assert isinstance(errors, list)
    assert sorted(e["field"] for e in errors) == sorted(fields)
    assert all(e["message"] for e in errors)


def test_service_validation_is_422_problem(client: TestClient) -> None:
    body = assert_problem(client.post("/v1/notes", json={"title": "   "}), 422)
    assert body["errors"] == [{"field": "title", "message": "must not be blank"}]


@pytest.mark.parametrize(
    "content", [b"{not json", b"[1, 2]", b'"a string"', b""], ids=["bad", "array", "str", "empty"]
)
def test_malformed_body_is_400_problem(client: TestClient, content: bytes) -> None:
    response = client.post(
        "/v1/notes", content=content, headers={"content-type": "application/json"}
    )
    assert_problem(response, 400)


def test_unknown_route_is_404_problem(client: TestClient) -> None:
    assert_problem(client.get("/nope"), 404)


def test_wrong_method_is_405_problem(client: TestClient) -> None:
    assert_problem(client.put("/v1/notes"), 405)


def test_body_too_large_by_content_length(client: TestClient) -> None:
    big = json.dumps({"title": "t", "body": "x" * MAX_BODY_BYTES}).encode()
    response = client.post("/v1/notes", content=big, headers={"content-type": "application/json"})
    assert_problem(response, 413)


def test_body_too_large_while_streaming(client: TestClient) -> None:
    def chunks() -> Iterator[bytes]:
        yield b'{"title": "t", "body": "'
        for _ in range(17):
            yield b"x" * 65536
        yield b'"}'

    response = client.post(
        "/v1/notes", content=chunks(), headers={"content-type": "application/json"}
    )
    assert_problem(response, 413)


def test_invalid_content_length_is_400(client: TestClient) -> None:
    response = client.post(
        "/v1/notes",
        content=b"{}",
        headers={"content-type": "application/json", "content-length": "x"},
    )
    assert response.status_code == 400


def test_unhandled_error_is_500_problem_without_details(
    client: TestClient, app: FastAPI, caplog: pytest.LogCaptureFixture
) -> None:
    async def boom() -> None:
        raise RuntimeError("secret internals")

    app.add_api_route("/boom", boom)
    with caplog.at_level(logging.ERROR):
        response = client.get("/boom", headers={"x-request-id": "req-500"})
    body = assert_problem(response, 500)
    assert "secret" not in response.text
    assert body["detail"] == "An unexpected error occurred."
    assert response.headers["x-content-type-options"] == "nosniff"
    assert any("unhandled error" in r.getMessage() for r in caplog.records)


def test_slow_request_is_503_problem(readiness: Readiness) -> None:
    from {{APP_SNAKE}}.http.middleware import RecoveryMiddleware  # noqa: PLC0415

    app = FastAPI()

    async def slow() -> None:
        import asyncio  # noqa: PLC0415

        await asyncio.sleep(1)

    app.add_api_route("/slow", slow)
    app.add_middleware(RecoveryMiddleware, deadline_seconds=0.01)
    with TestClient(app) as c:
        response = c.get("/slow")
    assert response.status_code == 503
    assert response.headers["content-type"] == PROBLEM


# ---------------------------------------------------------------- middleware


def test_request_id_is_echoed(client: TestClient) -> None:
    response = client.get("/healthz", headers={"x-request-id": "abc-123"})
    assert response.headers["x-request-id"] == "abc-123"


@pytest.mark.parametrize("incoming", [None, "bad id with spaces", "x" * 200])
def test_request_id_is_generated_when_missing_or_invalid(
    client: TestClient, incoming: str | None
) -> None:
    headers = {"x-request-id": incoming} if incoming else {}
    generated = client.get("/healthz", headers=headers).headers["x-request-id"]
    assert generated != incoming
    assert len(generated) == 32


@pytest.mark.parametrize("path", ["/healthz", "/v1/notes", "/nope"])
def test_security_headers(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert response.headers["x-content-type-options"] == "nosniff"
    assert response.headers["referrer-policy"] == "no-referrer"
    assert response.headers["cache-control"] == "no-store"


def test_access_log_line(client: TestClient, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.INFO, logger="access"):
        client.get("/healthz", headers={"x-request-id": "log-1"})
    record = next(r for r in caplog.records if r.name == "access")
    assert record.__dict__["method"] == "GET"
    assert record.__dict__["path"] == "/healthz"
    assert record.__dict__["status"] == 200
    assert record.__dict__["duration_ms"] >= 0


# ---------------------------------------------------------------- docs exposure


def test_docs_available_outside_prod(client: TestClient) -> None:
    assert client.get("/docs").status_code == 200
    assert client.get("/openapi.json").status_code == 200


def test_docs_disabled_in_prod(readiness: Readiness) -> None:
    app = create_app(make_settings(app_env="prod"), fake_dependencies(make_service(), readiness))
    with TestClient(app) as c:
        for path in ("/docs", "/redoc", "/openapi.json"):
            assert_problem(c.get(path), 404)
