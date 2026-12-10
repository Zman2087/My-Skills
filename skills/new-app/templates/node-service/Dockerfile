# syntax=docker/dockerfile:1
# Build on Node 24 (Debian 13 "trixie", the same Debian as the runtime image), run on distroless.
# Renovate pins these tags to digests.
FROM node:24.24.0-trixie-slim AS build
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json .npmrc ./
RUN npm ci --no-audit
COPY --chown=node:node tsconfig.json tsconfig.build.json ./
COPY --chown=node:node src ./src
RUN npm run build && npm ci --omit=dev --no-audit

FROM gcr.io/distroless/nodejs24-debian13:nonroot
ARG VERSION=0.0.0-dev
ARG GIT_COMMIT=unknown
ENV NODE_ENV=production \
    VERSION=${VERSION} \
    GIT_COMMIT=${GIT_COMMIT}
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY migrations ./migrations
# distroless :nonroot runs as uid 65532. It has no shell or curl, so there is no HEALTHCHECK:
# the orchestrator probes GET /healthz (liveness) and GET /readyz (readiness).
USER 65532:65532
EXPOSE 8080
# The image also runs migrations: docker run --rm --env DATABASE_URL=... {{APP_NAME}}:dev dist/migrate.js up
CMD ["dist/main.js"]
