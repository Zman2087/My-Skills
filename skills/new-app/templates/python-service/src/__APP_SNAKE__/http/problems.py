"""RFC 9457 problem+json responses and the exception handlers that produce them."""

from __future__ import annotations

import logging
from collections.abc import Mapping, Sequence
from http import HTTPStatus
from typing import Any, cast

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from ..notes.domain import (
    FieldError,
    InvalidCursorError,
    NoteNotFoundError,
    NoteValidationError,
)

PROBLEM_JSON = "application/problem+json"
# Change to a URL you own that documents each problem type.
PROBLEM_BASE = "https://example.com/problems/"

_SLUGS: dict[int, str] = {
    400: "malformed-request",
    404: "not-found",
    405: "method-not-allowed",
    413: "payload-too-large",
    422: "validation-error",
    500: "internal-error",
    503: "service-unavailable",
}

log = logging.getLogger(__name__)


def problem_body(
    status: int,
    detail: str,
    instance: str,
    *,
    errors: Sequence[FieldError] | None = None,
) -> dict[str, Any]:
    slug = _SLUGS.get(status)
    body: dict[str, Any] = {
        "type": PROBLEM_BASE + slug if slug else "about:blank",
        "title": HTTPStatus(status).phrase,
        "status": status,
        "detail": detail,
        "instance": instance,
    }
    if errors is not None:
        body["errors"] = [{"field": e.field, "message": e.message} for e in errors]
    return body


def problem(
    status: int,
    detail: str,
    instance: str,
    *,
    errors: Sequence[FieldError] | None = None,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    return JSONResponse(
        problem_body(status, detail, instance, errors=errors),
        status_code=status,
        media_type=PROBLEM_JSON,
        headers=headers,
    )


def _field_name(loc: Sequence[int | str]) -> str:
    # ("body", "title") -> "title"; ("query", "limit") -> "limit"
    return ".".join(str(part) for part in loc[1:]) or str(loc[0])


async def _on_request_validation(request: Request, exc: Exception) -> JSONResponse:
    errs = cast(RequestValidationError, exc).errors()
    path = request.url.path
    if any(e.get("type") == "json_invalid" for e in errs):
        return problem(400, "The request body is not valid JSON.", path)
    if any(tuple(e.get("loc", ())) == ("body",) for e in errs):
        return problem(400, "The request body must be a JSON object.", path)
    fields = [FieldError(_field_name(e.get("loc", ("request",))), str(e.get("msg"))) for e in errs]
    return problem(422, "The request has invalid fields.", path, errors=fields)


async def _on_http_exception(request: Request, exc: Exception) -> JSONResponse:
    http_exc = cast(StarletteHTTPException, exc)
    detail = {
        404: "No resource at this path.",
        405: "Method not allowed on this path.",
    }.get(http_exc.status_code, HTTPStatus(http_exc.status_code).description)
    return problem(http_exc.status_code, detail, request.url.path, headers=http_exc.headers)


async def _on_not_found(request: Request, exc: Exception) -> JSONResponse:
    return problem(404, "Note not found.", request.url.path)


async def _on_validation(request: Request, exc: Exception) -> JSONResponse:
    errors = cast(NoteValidationError, exc).errors
    return problem(422, "The request has invalid fields.", request.url.path, errors=errors)


async def _on_invalid_cursor(request: Request, exc: Exception) -> JSONResponse:
    return problem(
        422,
        "The request has invalid fields.",
        request.url.path,
        errors=[FieldError("cursor", "is not a cursor issued by this API")],
    )


def register_problem_handlers(app: FastAPI) -> None:
    """Replace FastAPI's default error bodies (including the 422 shape) with problem+json."""
    app.add_exception_handler(RequestValidationError, _on_request_validation)
    app.add_exception_handler(StarletteHTTPException, _on_http_exception)
    app.add_exception_handler(NoteNotFoundError, _on_not_found)
    app.add_exception_handler(NoteValidationError, _on_validation)
    app.add_exception_handler(InvalidCursorError, _on_invalid_cursor)
