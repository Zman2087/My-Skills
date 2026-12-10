# syntax=docker/dockerfile:1
# Multi-stage build: uv installs the locked dependencies in a builder, the final image is
# python slim with only the virtualenv and migrations, running as a non-root user.
# Base images are pinned by tag; Renovate pins and updates their digests.

# ---- builder ---------------------------------------------------------------
FROM ghcr.io/astral-sh/uv:0.13.13-python3.14-trixie-slim AS builder
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=0 \
    UV_CACHE_DIR=/tmp/uv-cache \
    UV_PROJECT_ENVIRONMENT=/app/.venv
RUN groupadd --system --gid 10001 build \
 && useradd --system --uid 10001 --gid build --no-create-home build \
 && mkdir /app && chown build:build /app
WORKDIR /app
USER build
# Dependencies first (a cached layer), then the project itself, non-editable.
RUN --mount=type=cache,target=/tmp/uv-cache,uid=10001,gid=10001 \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --locked --no-dev --no-install-project
COPY --chown=build:build pyproject.toml uv.lock README.md ./
COPY --chown=build:build src ./src
RUN --mount=type=cache,target=/tmp/uv-cache,uid=10001,gid=10001 \
    uv sync --locked --no-dev --no-editable

# ---- runtime ---------------------------------------------------------------
FROM python:3.14.11-slim-trixie AS runtime
ARG VERSION=0.0.0-dev
ARG GIT_COMMIT=unknown
# No package manager at runtime: the app's virtualenv has no pip, and the base image's pip is
# removed (less attack surface; its vendored SBOM also trips image scanners).
RUN python -m pip uninstall --yes --quiet --root-user-action=ignore pip \
 && groupadd --system --gid 10001 app \
 && useradd --system --uid 10001 --gid app --no-create-home --shell /usr/sbin/nologin app
WORKDIR /app
# Owned by root and read-only to the app user: the process cannot modify its own code.
COPY --from=builder /app/.venv /app/.venv
COPY migrations ./migrations
ENV PATH="/app/.venv/bin:${PATH}" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_ENV=prod \
    VERSION=${VERSION} \
    GIT_COMMIT=${GIT_COMMIT}
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.environ.get('PORT', '8080') + '/healthz', timeout=2)"]
# Migrations: docker run --rm --env-file .env <image> python -m {{APP_SNAKE}}.migrate up
CMD ["python", "-m", "{{APP_SNAKE}}.main"]
