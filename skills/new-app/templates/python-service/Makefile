# {{APP_NAME}}: the only entry point for humans, agents and CI. Works with GNU make 3.81+.
APP        := {{APP_SNAKE}}
IMAGE      ?= {{APP_NAME}}:dev
VERSION    ?= 0.0.0-dev
GIT_COMMIT ?= $(shell git rev-parse --short HEAD 2>/dev/null || echo unknown)
COVER_GATE := 80
RUN        := uv run --locked

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build migrate upgrade docker-build clean help

setup: ## Install Python, dependencies and the pre-commit hooks
	uv python install
	uv sync --locked
	@if [ -d .git ]; then $(RUN) pre-commit install; else echo "no .git yet: run 'git init && make setup' to install pre-commit hooks"; fi

fmt: ## Format code and apply safe lint fixes
	$(RUN) ruff format .
	$(RUN) ruff check --fix .

lint: ## Format check, lint and strict type check
	$(RUN) ruff format --check .
	$(RUN) ruff check .
	$(RUN) mypy

test: ## Tests with coverage (integration tests need Docker; skipped without it)
	$(RUN) pytest --cov --cov-report=term-missing --cov-report=xml
	$(RUN) coverage report --include='*/$(APP)/notes/*,*/$(APP)/http/*' --fail-under=$(COVER_GATE)

scan: ## Security scan: secrets, SAST, dependency CVEs (pip-audit), bandit, container config
	bash scripts/security-scan.sh .

check: lint test scan ## Everything CI runs

run: ## Run the service locally with .env
	uv run --locked --env-file .env python -m $(APP).main

build: docker-build ## Build the wheel and the production image
	uv build --wheel

migrate: ## Apply database migrations (uses DATABASE_URL from .env)
	uv run --locked --env-file .env python -m $(APP).migrate up

upgrade: ## Upgrade dependencies within the ranges in pyproject.toml, then re-check
	uv lock --upgrade
	uv sync --locked
	$(RUN) pre-commit autoupdate
	@echo "Review the diff of uv.lock and .pre-commit-config.yaml, then run 'make check'."

docker-build: ## Build the container image (override with IMAGE=name:tag)
	docker build --build-arg VERSION=$(VERSION) --build-arg GIT_COMMIT=$(GIT_COMMIT) -t $(IMAGE) .

clean: ## Remove build output, caches and coverage files
	rm -rf .venv dist build .mypy_cache .ruff_cache .pytest_cache htmlcov .coverage .coverage.* coverage.xml
	find . -type d -name __pycache__ -prune -exec rm -rf {} +

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-14s %s\n", $$1, $$2}'
