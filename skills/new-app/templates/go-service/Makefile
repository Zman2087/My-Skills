# {{APP_NAME}}: the only entry point for humans, agents and CI. `make help` lists the targets.
# Works with GNU make 3.81+ (macOS default).

APP        := {{APP_NAME}}
CMD        := ./cmd/{{APP_SNAKE}}
BIN        := bin/$(APP)
IMAGE      ?= $(APP):dev
VERSION    ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo 0.0.0-dev)
GIT_COMMIT ?= $(shell git rev-parse --short HEAD 2>/dev/null || echo unknown)
COVER_MIN  ?= 80
TOOL       := go tool -modfile=tools/go.mod
LDFLAGS    := -s -w -X main.version=$(VERSION) -X main.commit=$(GIT_COMMIT)
# Load .env (if present) into the environment of a single recipe line.
WITH_ENV   := set -a; [ -f .env ] && . ./.env; set +a;

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build migrate upgrade docker-build clean help

setup: ## Install dependencies, dev tools and pre-commit hooks; create .env
	go mod download
	go mod download -modfile=tools/go.mod
	$(TOOL) golangci-lint version
	@[ -f .env ] || { cp .env.example .env && echo "created .env from .env.example"; }
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; \
	else echo "pre-commit not found: install it (pipx install pre-commit) and re-run make setup"; fi

fmt: ## Format code in place (gofmt + goimports)
	$(TOOL) golangci-lint fmt

lint: ## Format check, go vet, linters (incl. gosec) and type check
	$(TOOL) golangci-lint fmt --diff
	go vet ./...
	$(TOOL) golangci-lint run

test: ## Unit + integration tests (race detector, coverage, 80% gate on service + http)
	go test -race -count=1 -coverprofile=coverage.out -covermode=atomic ./...
	go tool cover -func=coverage.out | tail -n 1
	bash scripts/coverage-gate.sh coverage.out $(COVER_MIN) /internal/notes/ /internal/http/

scan: ## Security scan: secrets, SAST, dependency CVEs (osv-scanner, govulncheck), gosec, container config
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs: lint + test + scan

run: ## Run the service locally with .env
	$(WITH_ENV) go run $(CMD)

build: ## Build the production binary into bin/
	CGO_ENABLED=0 go build -trimpath -ldflags "$(LDFLAGS)" -o $(BIN) $(CMD)

migrate: ## Apply database migrations (DATABASE_URL from .env); MIGRATE=down|status for others
	$(WITH_ENV) go run $(CMD) migrate $(or $(MIGRATE),up)

upgrade: ## Update dependencies and tools within their major versions, then tidy
	go get -u -t ./...
	go mod tidy
	go get -modfile=tools/go.mod -u tool
	@echo "Review the diff, then run: make check"

docker-build: ## Build the container image (IMAGE=name:tag)
	docker build --build-arg VERSION=$(VERSION) --build-arg GIT_COMMIT=$(GIT_COMMIT) -t $(IMAGE) .

clean: ## Remove build output and coverage files
	rm -rf bin coverage.out coverage.html

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{ printf "  %-14s %s\n", $$1, $$2 }'
