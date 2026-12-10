# syntax=docker/dockerfile:1
# Multi-stage build: compile a static binary as a non-root user, ship it on distroless (no shell).
# Base images are pinned by tag here; Renovate pins and updates their digests.
#
#   docker run --rm -e <APP>_API_URL=https://notes.example.com -e <APP>_TOKEN {{APP_NAME}}:dev list

FROM golang:1.26.12-trixie AS build
ARG VERSION=0.0.0-dev
ARG GIT_COMMIT=unknown
RUN useradd --uid 10001 --create-home builder
USER builder
WORKDIR /home/builder/src
ENV CGO_ENABLED=0 GOFLAGS=-mod=readonly
COPY --chown=builder . .
RUN --mount=type=cache,target=/home/builder/.cache/go-build,uid=10001 \
    go build -trimpath -ldflags "-s -w -X main.version=${VERSION} -X main.commit=${GIT_COMMIT}" \
      -o /home/builder/{{APP_NAME}} ./cmd/{{APP_SNAKE}}

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /home/builder/{{APP_NAME}} /usr/local/bin/{{APP_NAME}}
USER 65532:65532
# A command-line tool: no EXPOSE and no HEALTHCHECK, because nothing listens. Configure it
# with environment variables; the config file is for people's own machines.
ENTRYPOINT ["/usr/local/bin/{{APP_NAME}}"]
CMD ["--help"]
