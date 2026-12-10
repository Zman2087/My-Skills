---
name: lang-java
description: Use when writing, reviewing or testing Java (or Kotlin on the JVM) code. House Java style on top of eng-standards: Java 25 + Spring Boot, Maven, layering, records, validation, JDBC, logging, testing, formatting and security tooling.
---

# Java house style
Template: `new-app` → `java-service`. Contract: `eng-standards`. Security: `secure-code`.

- **Toolchain:** Java 25 LTS (`maven.compiler.release`), Maven Wrapper committed (`./mvnw`), Spring Boot parent manages versions. No JDK? `make` falls back to the `maven:3-eclipse-temurin-25` container.
- **Layout** (the `java-service` template, same shape as every other language): `Application` (wiring), `<root>.notes` (the feature: `Note` record, `NotesService`, `NotesRepository` interface, domain exceptions; no Spring web or JDBC imports), `<root>.http` (`NotesController`, request/response DTO records, filters, `ProblemHandler`), `<root>.postgres` (`JdbcNotesRepository`, readiness), `<root>.config`. New feature = new package beside `notes` plus its controller in `http` and its repository in `postgres`. Tests mirror the packages under `src/test/java`. No `util`/`common`/`helper` packages, no layer-first `controllers/ services/ repositories/` trees. Keep classes package-private unless another package needs them.
- **Naming:** `PascalCase` types, `camelCase` methods and fields, `UPPER_SNAKE_CASE` constants, lowercase packages without underscores where possible; methods are verbs (`archiveNote`), booleans `isX`/`hasX`; no Hungarian prefixes, no `I` on interfaces, no `Impl` suffix (name the implementation by what it is: `JdbcNotesRepository`).
- **Docs:** Javadoc on every public type and method (what, `@param`, `@return`, `@throws`); `package-info.java` stating each package's job; comments explain why. Methods under ~40 lines, ≤ 4 parameters (a record beyond that).
- **Style:** Spotless (palantir-java-format) enforced in `make lint`; records for DTOs and value objects; `final` fields, constructor injection only (no field `@Autowired`); `Optional` only as a return type; no Lombok; sealed interfaces for closed hierarchies; `var` only when the type is obvious.
- **Web:** `@RestController` thin; Bean Validation (`@Valid`, `@NotBlank`, `@Size`) on request records; `ProblemDetail` + `@RestControllerAdvice` for RFC 9457; Jackson `FAIL_ON_UNKNOWN_PROPERTIES` on for requests.
- **Data:** `JdbcClient` with named parameters, SQL in the repository only; Flyway migrations; `@Transactional` on service methods that need it, not on controllers. No JPA unless the domain really needs an ORM (ADR it).
- **Errors:** unchecked domain exceptions (`NoteNotFoundException`) mapped in one advice; never catch `Exception` except at the boundary; never swallow `InterruptedException` (restore the flag).
- **Logging:** SLF4J, structured JSON (Spring Boot structured logging), MDC `request_id`; parameterised messages, no string concatenation; no secrets.
- **Performance:** measure first (JFR / async-profiler, `EXPLAIN ANALYZE`); stream large results (`JdbcClient` `.stream()` in try-with-resources) instead of loading lists; batch writes; no N+1.
- **Concurrency:** virtual threads on (`spring.threads.virtual.enabled=true`); no shared mutable state in beans.
- **Tests:** JUnit 5 + AssertJ, `@WebMvcTest`/MockMvc for controllers, plain unit tests with fakes for services, Testcontainers Postgres for repositories, JaCoCo 80% gate. `@ParameterizedTest` for tables.
- **Security:** Spring Security when there's auth (deny by default); SpotBugs + find-sec-bugs (`-Psecurity`) and OSV clean; never Java serialisation; no default typing in Jackson.
