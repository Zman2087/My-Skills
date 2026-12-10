# {{APP_NAME}}: the only entry point for humans, agents and CI. GNU make 3.81 compatible.
SHELL := /bin/bash
IMAGE ?= {{APP_NAME}}
# Public, compiled into the bundle. Empty = same origin (nginx proxies /v1 to the API).
VITE_API_URL ?=

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build migrate upgrade docker-build clean help

setup: ## Install dependencies (npm ci) and pre-commit hooks
	npm ci
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "pre-commit not found: skipping hooks (pipx install pre-commit)"; fi

fmt: ## Format and auto-fix
	npm run fmt

lint: ## Format check, eslint (typescript-eslint strict, jsx-a11y strict, react-hooks, security), tsc
	npm run lint

test: ## Component and API client tests (vitest + Testing Library) with the 80% coverage gate
	npm test

scan: ## Security scan: secrets, SAST, dependency CVEs, Dockerfile/IaC (+ npm audit)
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs

run: ## Vite dev server on http://localhost:5173, proxying /v1 to API_PROXY_TARGET (see .env)
	npm run dev

build: ## Type-check and build the static bundle into dist/
	npm run build

migrate: ## Nothing to migrate: the web app has no database
	@echo "{{APP_NAME}} has no database: nothing to migrate."

upgrade: ## Update dependencies within their major versions, then re-check
	npx --yes npm-check-updates@23.1.1 --upgrade --target minor
	npm install
	npm audit --omit=dev
	$(MAKE) lint test

docker-build: ## Build the nginx image ({{APP_NAME}}:dev, override with IMAGE=) serving dist/ with security headers and CSP
	docker build --build-arg VITE_API_URL=$(VITE_API_URL) -t $(IMAGE):dev .

clean: ## Remove build output, coverage and node_modules
	rm -rf dist coverage node_modules

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-14s %s\n", $$1, $$2}'
