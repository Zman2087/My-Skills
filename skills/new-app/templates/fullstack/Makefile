# {{APP_NAME}}: one entry point for both parts (api/ and web/). Every standard target runs in each
# part; `make -C api <target>` or `make -C web <target>` runs one. GNU make 3.81 compatible.
SHELL := /bin/bash
PARTS := api web

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build migrate upgrade docker-build clean help _run-api _run-web _scan-secrets

# Runs the target in every part, even after one fails, and fails at the end if any did.
setup fmt lint test build upgrade clean: ## (each) run the target in api/ and web/
	@rc=0; for part in $(PARTS); do echo "==> $$part: make $@"; $(MAKE) -C $$part $@ || rc=1; done; exit $$rc

scan: ## Security scan of each part, plus a secrets scan of the whole repo and its history
	@rc=0; for part in $(PARTS); do echo "==> $$part: make scan"; $(MAKE) -C $$part scan || rc=1; done; \
	  $(MAKE) _scan-secrets || rc=1; exit $$rc

check: lint test scan ## lint + test + scan in both parts (what CI runs)

run: ## Run the API (:8080) and the web dev server (:5173, proxies /v1 to the API) together; Ctrl-C stops both
	$(MAKE) -j 2 _run-api _run-web

_run-api:
	$(MAKE) -C api run

_run-web:
	$(MAKE) -C web run

# The parts' scans see only their own directory; git history lives at the root.
_scan-secrets:
	@echo "==> repo: secrets (gitleaks)"
	@if command -v gitleaks >/dev/null 2>&1; then gitleaks detect --source . --redact --no-banner; \
	elif docker info >/dev/null 2>&1; then docker run --rm -v "$(CURDIR):/src" -w /src zricethezav/gitleaks:latest detect --source /src --redact --no-banner; \
	else echo "SKIPPED: gitleaks (install it or start Docker)"; test "$${STRICT:-0}" != 1; fi

migrate: ## Apply the API's database migrations (start the db first: docker compose up -d db)
	$(MAKE) -C api migrate

docker-build: ## Build both images ({{APP_NAME}}-api:dev, {{APP_NAME}}-web:dev), the ones compose.yaml runs
	$(MAKE) -C api docker-build IMAGE={{APP_NAME}}-api
	$(MAKE) -C web docker-build IMAGE={{APP_NAME}}-web

help: ## List targets
	@grep -E '^[a-z][a-z -]*:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-40s %s\n", $$1, $$2}'
