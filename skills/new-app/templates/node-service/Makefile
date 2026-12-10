# {{APP_NAME}}: the only entry point for humans, agents and CI. GNU make 3.81 compatible.
SHELL := /bin/bash
IMAGE ?= {{APP_NAME}}
VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo 0.0.0-dev)
GIT_COMMIT ?= $(shell git rev-parse --short HEAD 2>/dev/null || echo unknown)

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build migrate upgrade docker-build clean help

setup: ## Install dependencies (npm ci) and pre-commit hooks
	npm ci
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "pre-commit not found: skipping hooks (pipx install pre-commit)"; fi

fmt: ## Format and auto-fix
	npm run fmt

lint: ## Format check, eslint (typescript-eslint strict + security), tsc --noEmit
	npm run lint

test: ## Unit, HTTP and (with Docker) Postgres integration tests, with the 80% coverage gate
	npm test

scan: ## Security scan: secrets, SAST, dependency CVEs, Dockerfile/IaC (+ npm audit)
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs

run: ## Run locally with .env, restarting on change (needs `docker compose up -d db` and `make migrate`)
	npm run dev

build: ## Compile to dist/ and build the Docker image
	npm run build
	$(MAKE) docker-build

migrate: ## Apply pending migrations from migrations/ (`npm run migrate -- down` reverts the last one)
	npm run migrate

upgrade: ## Update dependencies within their major versions, then re-check
	npx --yes npm-check-updates@23.1.1 --upgrade --target minor
	npm install
	npm audit --omit=dev
	$(MAKE) lint test

docker-build: ## Build the production image ({{APP_NAME}}:dev, override with IMAGE=)
	docker build --build-arg VERSION=$(VERSION) --build-arg GIT_COMMIT=$(GIT_COMMIT) -t $(IMAGE):dev .

clean: ## Remove build output, coverage and node_modules
	rm -rf dist coverage node_modules

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-14s %s\n", $$1, $$2}'
