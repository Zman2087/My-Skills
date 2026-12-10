"""Pure ASGI middleware. Order (outermost first): request ID -> access log -> recovery ->
security headers -> body size limit. `install_middleware` adds them in that order."""

from __future__ import annotations

import asyncio
import json
import logging
import re
import time
import uuid

from fastapi import FastAPI, HTTPException
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from ..logs import request_id_var
from .problems import PROBLEM_JSON, problem_body

REQUEST_ID_HEADER = "x-request-id"
MAX_BODY_BYTES = 1024 * 1024  # 1 MiB
REQUEST_DEADLINE_SECONDS = 15.0
_VALID_REQUEST_ID = re.compile(r"^[A-Za-z0-9._:-]{1,128}$")
SECURITY_HEADERS = (
    ("x-content-type-options", "nosniff"),
    ("referrer-policy", "no-referrer"),
    ("cache-control", "no-store"),
)

access_log = logging.getLogger("access")
error_log = logging.getLogger(__name__)


async def _send_problem(send: Send, status: int, detail: str, instance: str) -> None:
    body = json.dumps(problem_body(status, detail, instance)).encode()
    await send(
        {
            "type": "http.response.start",
            "status": status,
            "headers": [
                (b"content-type", PROBLEM_JSON.encode()),
                (b"content-length", str(len(body)).encode()),
                *((name.encode(), value.encode()) for name, value in SECURITY_HEADERS),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})


class RequestIdMiddleware:
    """Accept a well-formed X-Request-ID or generate one; echo it and expose it to logging."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        incoming = dict(scope["headers"]).get(REQUEST_ID_HEADER.encode(), b"").decode("latin-1")
        request_id = incoming if _VALID_REQUEST_ID.match(incoming) else uuid.uuid4().hex
        token = request_id_var.set(request_id)

        async def send_with_id(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        finally:
            request_id_var.reset(token)


class AccessLogMiddleware:
    """One JSON line per request: method, path, status, duration_ms (request_id from context)."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = time.perf_counter()
        status = 500

        async def capture_status(message: Message) -> None:
            nonlocal status
            if message["type"] == "http.response.start":
                status = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, capture_status)
        finally:
            access_log.info(
                "request",
                extra={
                    "method": scope["method"],
                    "path": scope["path"],
                    "status": status,
                    "duration_ms": round((time.perf_counter() - started) * 1000, 2),
                },
            )


class RecoveryMiddleware:
    """Turn unhandled exceptions into a 500 problem and overlong requests into a 503 problem.
    Details go to the log (with the request ID), never to the client."""

    def __init__(self, app: ASGIApp, deadline_seconds: float = REQUEST_DEADLINE_SECONDS) -> None:
        self.app = app
        self.deadline_seconds = deadline_seconds

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        started = False

        async def track(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
            await send(message)

        try:
            async with asyncio.timeout(self.deadline_seconds):
                await self.app(scope, receive, track)
        except TimeoutError:
            error_log.warning("request exceeded deadline", extra={"path": scope["path"]})
            if not started:
                await _send_problem(send, 503, "The request took too long.", scope["path"])
        except Exception:  # noqa: BLE001  # last resort: any error becomes a 500 problem
            error_log.exception("unhandled error", extra={"path": scope["path"]})
            if not started:
                await _send_problem(send, 500, "An unexpected error occurred.", scope["path"])


class SecurityHeadersMiddleware:
    """Headers every API response carries."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def add_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for name, value in SECURITY_HEADERS:
                    headers.setdefault(name, value)
            await send(message)

        await self.app(scope, receive, add_headers)


class BodySizeLimitMiddleware:
    """Reject bodies over `max_bytes` with 413: by Content-Length up front, or while streaming."""

    def __init__(self, app: ASGIApp, max_bytes: int = MAX_BODY_BYTES) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        declared = dict(scope["headers"]).get(b"content-length")
        if declared is not None and (not declared.isdigit() or int(declared) > self.max_bytes):
            status, detail = (
                (413, "The request body is too large.")
                if declared.isdigit()
                else (400, "Invalid Content-Length header.")
            )
            await _send_problem(send, status, detail, scope["path"])
            return
        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max_bytes:
                    # FastAPI re-raises HTTPException from body parsing; the problem handler
                    # renders it as a 413 problem.
                    raise HTTPException(status_code=413)
            return message

        await self.app(scope, limited_receive, send)


def install_middleware(app: FastAPI) -> None:
    # Starlette wraps in reverse order of registration: the last added runs first.
    app.add_middleware(BodySizeLimitMiddleware)
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(RecoveryMiddleware)
    app.add_middleware(AccessLogMiddleware)
    app.add_middleware(RequestIdMiddleware)
