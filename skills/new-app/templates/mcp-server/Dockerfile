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
ENV NODE_ENV=production \
    VERSION=${VERSION}
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# distroless :nonroot runs as uid 65532. It has no shell or curl, so there is no HEALTHCHECK:
# in HTTP mode the orchestrator probes GET /healthz. stdio mode has no port at all:
#   docker run -i --rm -e NOTES_API_URL=... {{APP_NAME}}:dev
# HTTP mode inside a container must listen on all interfaces (publish the port on 127.0.0.1 only):
#   docker run --rm -p 127.0.0.1:8081:8080 -e MCP_TRANSPORT=http -e MCP_HTTP_HOST=0.0.0.0 \
#     -e PORT=8080 -e MCP_HTTP_TOKEN=... -e NOTES_API_URL=... {{APP_NAME}}:dev
USER 65532:65532
EXPOSE 8080
CMD ["dist/main.js"]
