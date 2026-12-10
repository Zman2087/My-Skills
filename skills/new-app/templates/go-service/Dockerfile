# syntax=docker/dockerfile:1
# Multi-stage build: compile a static binary as a non-root user, ship it on distroless (no shell).
# Base images are pinned by tag here; Renovate pins and updates their digests.

FROM golang:1.26.12-trixie AS build
ARG VERSION=0.0.0-dev
ARG GIT_COMMIT=unknown
RUN useradd --uid 10001 --create-home builder
USER builder
WORKDIR /home/builder/src
ENV CGO_ENABLED=0 GOFLAGS=-mod=readonly
COPY --chown=builder go.mod go.sum ./
RUN --mount=type=cache,target=/go/pkg/mod,uid=10001 go mod download && go mod verify
COPY --chown=builder . .
RUN --mount=type=cache,target=/go/pkg/mod,uid=10001 \
    --mount=type=cache,target=/home/builder/.cache/go-build,uid=10001 \
    go build -trimpath -ldflags "-s -w -X main.version=${VERSION} -X main.commit=${GIT_COMMIT}" \
      -o /home/builder/app ./cmd/{{APP_SNAKE}}

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /home/builder/app /app
USER 65532:65532
EXPOSE 8080
# No HEALTHCHECK: distroless has no shell or curl. The orchestrator probes GET /healthz (liveness)
# and GET /readyz (readiness). Run migrations as a one-off: docker run ... <image> migrate up
ENTRYPOINT ["/app"]
