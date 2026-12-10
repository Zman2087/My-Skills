"""The FastAPI app factory: routes, middleware, problem handlers and lifecycle."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from ..config import Settings
from .deps import DependenciesFactory
from .middleware import install_middleware
from .problems import register_problem_handlers
from .routes import notes, ops


def create_app(settings: Settings, deps_factory: DependenciesFactory) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        async with deps_factory() as deps:
            app.state.deps = deps
            yield

    docs = settings.app_env != "prod"  # no interactive docs or schema endpoint in production
    app = FastAPI(
        title="{{APP_NAME}}",
        version=settings.version,
        lifespan=lifespan,
        docs_url="/docs" if docs else None,
        redoc_url="/redoc" if docs else None,
        openapi_url="/openapi.json" if docs else None,
    )
    app.state.settings = settings
    app.include_router(ops)
    app.include_router(notes)
    register_problem_handlers(app)
    install_middleware(app)
    return app
