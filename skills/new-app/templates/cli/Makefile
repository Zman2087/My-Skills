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
# Release targets for `make dist` (GOOS/GOARCH pairs).
PLATFORMS  ?= linux/amd64 linux/arm64 darwin/amd64 darwin/arm64 windows/amd64 windows/arm64
# The CLI reads <APP>_API_URL and <APP>_TOKEN (the app name in upper snake case).
ENV_PREFIX := $(shell echo '$(APP)' | tr 'a-z-' 'A-Z_')
# Arguments for `make run`, e.g. make run ARGS="list --all".
ARGS       ?= --help
# Load .env (if present) into the environment of a single recipe line.
WITH_ENV   := set -a; [ -f .env ] && . ./.env; set +a;

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build dist upgrade docker-build clean help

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

test: ## Tests with the race detector and coverage (80% gate on cli, api, config, notes)
	go test -race -count=1 -coverprofile=coverage.out -covermode=atomic ./...
	go tool cover -func=coverage.out | tail -n 1
	bash scripts/coverage-gate.sh coverage.out $(COVER_MIN) /internal/cli/ /internal/api/ /internal/config/ /internal/notes/

scan: ## Security scan: secrets, SAST, dependency CVEs (osv-scanner, govulncheck), gosec, container config
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs: lint + test + scan

run: ## Run the CLI with API_URL/TOKEN from .env: make run ARGS="list --all"
	@$(WITH_ENV) $(ENV_PREFIX)_API_URL="$${API_URL:-$$$(ENV_PREFIX)_API_URL}" $(ENV_PREFIX)_TOKEN="$${TOKEN:-$$$(ENV_PREFIX)_TOKEN}" \
		go run -ldflags "$(LDFLAGS)" $(CMD) $(ARGS)

build: ## Build the binary into bin/ with version and commit stamped in
	CGO_ENABLED=0 go build -trimpath -ldflags "$(LDFLAGS)" -o $(BIN) $(CMD)

dist: ## Cross-compile release binaries into dist/ (linux, darwin, windows x amd64, arm64) + SHA256SUMS
	@rm -rf dist && mkdir -p dist
	@for p in $(PLATFORMS); do \
		os=$${p%/*}; arch=$${p#*/}; ext=""; [ "$$os" = windows ] && ext=.exe; \
		out="dist/$(APP)_$(VERSION)_$${os}_$${arch}$$ext"; echo "  $$out"; \
		CGO_ENABLED=0 GOOS=$$os GOARCH=$$arch go build -trimpath -ldflags "$(LDFLAGS)" -o "$$out" $(CMD) || exit 1; \
	done
	@cd dist && if command -v sha256sum >/dev/null 2>&1; then sha256sum $(APP)_*; else shasum -a 256 $(APP)_*; fi > SHA256SUMS
	@echo "  dist/SHA256SUMS"

upgrade: ## Update dependencies and tools within their major versions, then tidy
	go get -u -t ./...
	go mod tidy
	go get -modfile=tools/go.mod -u tool
	@echo "Review the diff, then run: make check"

docker-build: ## Build the container image (IMAGE=name:tag)
	docker build --build-arg VERSION=$(VERSION) --build-arg GIT_COMMIT=$(GIT_COMMIT) -t $(IMAGE) .

clean: ## Remove build output and coverage files
	rm -rf bin dist coverage.out coverage.html

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{ printf "  %-14s %s\n", $$1, $$2 }'
