# {{APP_NAME}}: the only entry point for humans, agents and CI. GNU make 3.81 compatible.
SHELL := /bin/bash
IMAGE ?= {{APP_NAME}}
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo 0.0.0-dev)
# MCP Inspector, pinned (and older than .npmrc's 7-day min-release-age, so npx accepts it).
INSPECTOR ?= @modelcontextprotocol/inspector@2.17.0

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build upgrade docker-build inspect clean help

setup: ## Install dependencies (npm ci) and pre-commit hooks
	npm ci
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "pre-commit not found: skipping hooks (pipx install pre-commit)"; fi

fmt: ## Format and auto-fix
	npm run fmt

lint: ## Format check, eslint (typescript-eslint strict + security), tsc --noEmit
	npm run lint

test: ## Tool handlers, MCP end-to-end, notes API client, HTTP transport and config tests, with the 80% coverage gate
	npm test

scan: ## Security scan: secrets, SAST, dependency CVEs, Dockerfile/IaC (+ npm audit)
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs

run: ## Run with .env (MCP_TRANSPORT=stdio speaks JSON-RPC on stdin/stdout; http serves 127.0.0.1:$PORT/mcp)
	npm run dev

build: ## Compile to dist/ and build the Docker image
	npm run build
	$(MAKE) docker-build

upgrade: ## Update dependencies within their major versions, then re-check
	npx --yes npm-check-updates@23.1.1 --upgrade --target minor
	npm install
	npm audit --omit=dev
	$(MAKE) lint test

docker-build: ## Build the production image ({{APP_NAME}}:dev, override with IMAGE=)
	docker build --build-arg VERSION=$(VERSION) -t $(IMAGE):dev .

inspect: ## Open the MCP Inspector on this server over stdio (reads .env; needs the notes API running)
	@command -v npx >/dev/null 2>&1 || { echo "npx not found: install Node 24 (see .nvmrc) or open the dev container"; exit 1; }
	npx --yes $(INSPECTOR) node --env-file-if-exists=.env src/main.ts

clean: ## Remove build output, coverage and node_modules
	rm -rf dist coverage node_modules

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-14s %s\n", $$1, $$2}'
