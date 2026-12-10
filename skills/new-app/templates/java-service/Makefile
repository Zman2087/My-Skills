# {{APP_NAME}}: the only entry point for humans, agents and CI. `make help` lists the targets.
# Works with GNU make 3.81+. Uses a local JDK 25 when `java` runs; otherwise runs Maven in Docker
# (image below, ~/.m2 cached in a named volume). Force Docker with `make <target> USE_DOCKER=1`.

SHELL := /bin/bash
.DEFAULT_GOAL := help

IMAGE ?= {{APP_NAME}}:dev
VERSION ?= 0.0.0-dev
GIT_COMMIT ?= $(shell git rev-parse --short HEAD 2>/dev/null || echo unknown)
MAVEN_IMAGE := maven:3.9.16-eclipse-temurin-25
M2_VOLUME := {{APP_NAME}}-m2
PORT := $(or $(shell sed -n 's/^PORT=//p' .env 2>/dev/null),8080)

ifeq ($(USE_DOCKER),)
USE_DOCKER := $(if $(shell java -version >/dev/null 2>&1 && echo yes),,1)
endif

ifeq ($(USE_DOCKER),1)
# The Docker socket lets Testcontainers start Postgres next to this container; localhost in
# DATABASE_URL is rewritten to the host, where compose publishes the db port.
DOCKER_RUN := docker run --rm -i --init -v "$(CURDIR)":/src -w /src -v $(M2_VOLUME):/root/.m2 \
	--add-host=host.docker.internal:host-gateway -v /var/run/docker.sock:/var/run/docker.sock \
	-e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal
DOCKER_DB_URL = $(shell sed -n 's/^DATABASE_URL=//p' .env | sed -e 's/@localhost:/@host.docker.internal:/' -e 's/@127\.0\.0\.1:/@host.docker.internal:/')
MVN := $(DOCKER_RUN) $(MAVEN_IMAGE) ./mvnw -B
RUN_MVN = $(DOCKER_RUN) -p $(PORT):$(PORT) --env-file .env -e DATABASE_URL='$(DOCKER_DB_URL)' $(MAVEN_IMAGE) ./mvnw -B -q
else
MVN := ./mvnw -B
RUN_MVN = set -a && . ./.env && set +a && ./mvnw -B -q
endif

.PHONY: setup fmt lint test scan check run build migrate upgrade docker-build clean help _env

setup: _env ## Install dependencies, pre-commit hooks and create .env
	$(MVN) -q -DskipTests test-compile
	@if command -v pre-commit >/dev/null 2>&1; then pre-commit install; else echo "pre-commit not found: install it (pipx install pre-commit) and re-run make setup"; fi

fmt: ## Format Java sources in place (Spotless, palantir-java-format)
	$(MVN) -q spotless:apply

lint: ## Format check + compile with all warnings as errors
	$(MVN) -q spotless:check test-compile

test: ## Unit, HTTP and repository tests + coverage gate (report: target/site/jacoco/index.html)
	$(MVN) test

scan: ## Security scan: secrets, SAST, dependency CVEs, SpotBugs/find-sec-bugs, container config
	bash scripts/security-scan.sh .

check: lint test scan ## Everything CI runs

run: _env ## Run locally with .env (start the db first: docker compose up -d db)
	$(RUN_MVN) spring-boot:run

build: ## Production jar (target/app.jar) and Docker image
	$(MVN) -q -DskipTests package
	$(MAKE) docker-build

migrate: _env ## Apply database migrations (Flyway) using DATABASE_URL from .env
	$(RUN_MVN) spring-boot:run -Dspring-boot.run.arguments=migrate

upgrade: ## Update the Spring Boot parent, plugins and dependencies (no major versions)
	$(MVN) -q versions:update-parent versions:update-properties versions:use-latest-releases \
		-DallowMajorUpdates=false -DgenerateBackupPoms=false
	@echo "Review the pom.xml diff, then run make check"

docker-build: ## Build the container image (override the tag with IMAGE=name:tag)
	docker build --build-arg VERSION=$(VERSION) --build-arg GIT_COMMIT=$(GIT_COMMIT) -t $(IMAGE) .

clean: ## Remove build output
	rm -rf target

help: ## List targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

_env:
	@test -f .env || cp .env.example .env
