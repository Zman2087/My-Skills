# {{APP_NAME}}: the only entry point for humans, agents and CI. GNU make 3.81 compatible.
SHELL := /bin/bash
# Public build-time values (API_URL); compiled into the app. See .env.example.
ENV_FILE ?= .env
COVERAGE_MIN ?= 80

.DEFAULT_GOAL := help
.PHONY: setup fmt lint test scan check run build release-android release-ios doctor upgrade clean help

setup: ## Fetch packages (pubspec.lock is committed) and install pre-commit hooks
	flutter pub get --enforce-lockfile
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "pre-commit not found: skipping hooks (pipx install pre-commit)"; fi

fmt: ## Apply dart fix suggestions and format
	dart fix --apply
	dart format lib test

lint: ## Format check + flutter analyze (very_good_analysis; infos fail too)
	dart format --output=none --set-exit-if-changed lib test
	flutter analyze --fatal-infos --fatal-warnings

test: ## Unit and widget tests with coverage, gate COVERAGE_MIN% of lines
	flutter test --coverage
	@awk -F: '/^LF:/{f+=$$2} /^LH:/{h+=$$2} END {p=(f?100*h/f:0); printf "line coverage: %.1f%% (%d/%d)\n", p, h, f; if (p < $(COVERAGE_MIN)) {print "coverage below $(COVERAGE_MIN)%"; exit 1}}' coverage/lcov.info

scan: ## Security scan: secrets, SAST, dependency CVEs (osv-scanner reads pubspec.lock)
	bash scripts/security-scan.sh .

check: lint test scan ## What CI runs

run: ## Run on a connected device, simulator or Chrome with the values in .env
	flutter run --dart-define-from-file=$(ENV_FILE)

build: ## Compile check that needs only the Flutter SDK: a release web build into build/web
	flutter build web --release --no-web-resources-cdn --dart-define-from-file=$(ENV_FILE)

release-android: ## Store bundle (needs the Android SDK and android/key.properties from your secret store)
	flutter build appbundle --release --obfuscate --split-debug-info=build/symbols --dart-define-from-file=$(ENV_FILE)

release-ios: ## Store archive (needs macOS, Xcode and signing set up in Xcode or fastlane match)
	flutter build ipa --release --obfuscate --split-debug-info=build/symbols --dart-define-from-file=$(ENV_FILE)

doctor: ## Check the Flutter toolchain
	flutter doctor -v

upgrade: ## Update packages within their constraints, show what needs a major bump, re-check
	flutter pub upgrade
	flutter pub outdated
	$(MAKE) lint test

clean: ## Remove build output, coverage and tool caches
	flutter clean
	rm -rf coverage

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "}; {printf "  %-16s %s\n", $$1, $$2}'
