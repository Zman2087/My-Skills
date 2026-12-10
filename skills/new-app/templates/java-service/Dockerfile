# syntax=docker/dockerfile:1
# Tags are pinned; Renovate pins and updates the digests.

FROM eclipse-temurin:25.0.4.1_1-jdk-noble AS build
WORKDIR /src
# Dependencies first so they are cached between source changes.
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 ./mvnw -q -B dependency:go-offline
COPY src/ src/
COPY migrations/ migrations/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -q -B -DskipTests package \
    && java -Djarmode=tools -jar target/app.jar extract --layers --launcher --destination /layers

FROM gcr.io/distroless/java25-debian13:nonroot
WORKDIR /app
# One layer per Spring Boot layer: dependencies change less often than application code.
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
ARG VERSION=0.0.0-dev
ARG GIT_COMMIT=unknown
ENV VERSION=${VERSION} GIT_COMMIT=${GIT_COMMIT} TZ=UTC
USER 65532:65532
EXPOSE 8080
# Distroless has no shell or curl, so no HEALTHCHECK: the orchestrator probes /healthz and /readyz.
# `docker run <image> migrate` applies database migrations and exits.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-XX:+ExitOnOutOfMemoryError", "org.springframework.boot.loader.launch.JarLauncher"]
