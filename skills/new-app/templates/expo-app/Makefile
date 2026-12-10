# {{APP_NAME}}: the only entry point for humans, agents and CI. GNU make 3.81 compatible.
SHELL := /bin/bash

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build doctor upgrade clean help

setup: ## Install dependencies (npm ci) and pre-commit hooks
	npm ci
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "pre-commit not found: skipping hooks (pipx install pre-commit)"; fi

fmt: ## Format and auto-fix
	npm run fmt

lint: ## Prettier check, eslint (expo + typescript-eslint strict + security), tsc --noEmit
	npm run lint

test: ## Unit and component tests (jest-expo + React Native Testing Library) with the 80% coverage gate
	npm test

scan: ## Security scan: secrets, SAST, dependency CVEs (+ npm audit)
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs

run: ## Expo dev server (press i / a / w for iOS simulator, Android emulator, web). Reads .env
	npx expo start

build: ## Bundle the JS for iOS, Android and web into dist/ (a compile check; store builds use EAS, see README)
	npm run build

doctor: ## Check the Expo config and that every package matches the SDK
	npx --yes expo-doctor@1.21.9

upgrade: ## Bring packages in line with the current Expo SDK, update the rest within their majors, re-check
	npx expo install --fix
	npx --yes npm-check-updates@23.1.1 --upgrade --target minor --reject '/^(expo|expo-.*|@expo\/.*|react|react-dom|react-native|react-native-.*|jest-expo|eslint-config-expo|@types\/react)$$/'
	npm install
	npm audit --omit=dev --audit-level=high
	$(MAKE) lint test

clean: ## Remove build output, coverage, Expo cache and node_modules
	rm -rf dist coverage .expo node_modules

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-14s %s\n", $$1, $$2}'
