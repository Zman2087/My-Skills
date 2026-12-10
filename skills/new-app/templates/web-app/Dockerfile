# syntax=docker/dockerfile:1
# Build the static bundle on Node 24, serve it with unprivileged nginx. Renovate pins tags to digests.
FROM node:24.24.0-trixie-slim AS build
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json .npmrc ./
RUN npm ci --no-audit
COPY --chown=node:node tsconfig.json vite.config.ts index.html ./
COPY --chown=node:node nginx ./nginx
COPY --chown=node:node public ./public
COPY --chown=node:node src ./src
# Public build-time setting (compiled into the bundle): never pass secrets here.
ARG VITE_API_URL=
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# nginx mainline (the line nginx recommends), with Alpine security fixes applied at build time.
FROM nginxinc/nginx-unprivileged:1.31.7-alpine
USER root
RUN apk upgrade --no-cache
COPY nginx/nginx.conf /etc/nginx/nginx.conf
COPY nginx/security-headers.conf /etc/nginx/security-headers.conf
COPY nginx/default.conf.template /etc/nginx/templates/conf.d/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
# The entrypoint renders templates into /tmp (writable even with a read-only root filesystem)
# and exports the container's DNS server as NGINX_LOCAL_RESOLVERS.
ENV NGINX_ENVSUBST_OUTPUT_DIR=/tmp \
    NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1 \
    NGINX_ENTRYPOINT_WORKER_PROCESSES_AUTOTUNE=0 \
    API_UPSTREAM=http://api:8080
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
