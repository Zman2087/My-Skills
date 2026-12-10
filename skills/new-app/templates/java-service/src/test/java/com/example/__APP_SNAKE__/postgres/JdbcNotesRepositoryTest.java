package com.example.{{APP_SNAKE}}.postgres;

import static org.assertj.core.api.Assertions.assertThat;

import com.example.{{APP_SNAKE}}.config.DatabaseConfig;
import com.example.{{APP_SNAKE}}.notes.Note;
import com.example.{{APP_SNAKE}}.notes.NotePatch;
import com.example.{{APP_SNAKE}}.notes.PageCursor;
import com.zaxxer.hikari.HikariDataSource;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Runs against a real Postgres in a container. Skipped (reported as disabled, never failed) when
 * Docker isn't available.
 */
@Testcontainers(disabledWithoutDocker = true)
class JdbcNotesRepositoryTest {

    @Container
    static final PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17-alpine");

    static HikariDataSource dataSource;
    JdbcNotesRepository repository;
    JdbcClient jdbc;

    @BeforeAll
    static void migrate() {
        dataSource = new HikariDataSource();
        dataSource.setJdbcUrl(POSTGRES.getJdbcUrl());
        dataSource.setUsername(POSTGRES.getUsername());
        dataSource.setPassword(POSTGRES.getPassword());
        DatabaseConfig.flyway(dataSource).migrate();
    }

    @AfterAll
    static void close() {
        dataSource.close();
    }

    @BeforeEach
    void setUp() {
        jdbc = JdbcClient.create(dataSource);
        jdbc.sql("TRUNCATE notes").update();
        repository = new JdbcNotesRepository(jdbc);
    }

    private static Note note(String title, Instant at) {
        return new Note(UUID.randomUUID(), title, "body", at, at);
    }

    @Test
    void migrationCreatesIndex() {
        Integer count = jdbc.sql("SELECT count(*) FROM pg_indexes WHERE indexname = 'ix_notes_created_at_id'")
                .query(Integer.class)
                .single();
        assertThat(count).isEqualTo(1);
    }

    @Test
    void insertFindUpdateDelete() {
        Instant now = Instant.now().truncatedTo(ChronoUnit.MICROS);
        Note note = note("Title", now);
        repository.insert(note);

        assertThat(repository.findById(note.id())).contains(note);

        Instant later = now.plusSeconds(1);
        Note updated = repository
                .update(note.id(), new NotePatch(null, "new body"), later)
                .orElseThrow();
        assertThat(updated.title()).isEqualTo("Title");
        assertThat(updated.body()).isEqualTo("new body");
        assertThat(updated.updatedAt()).isEqualTo(later);

        assertThat(repository.update(UUID.randomUUID(), new NotePatch("x", null), later))
                .isEmpty();
        assertThat(repository.delete(note.id())).isTrue();
        assertThat(repository.delete(note.id())).isFalse();
        assertThat(repository.findById(note.id())).isEmpty();
    }

    @Test
    void listIsNewestFirstAndKeysetPaginates() {
        Instant base = Instant.parse("2026-01-01T00:00:00.000001Z");
        for (int i = 0; i < 5; i++) {
            repository.insert(note("n" + i, base.plusMillis(i)));
        }

        List<Note> first = repository.list(2, Optional.empty());
        assertThat(first).extracting(Note::title).containsExactly("n4", "n3");

        Note last = first.get(1);
        List<Note> second = repository.list(10, Optional.of(new PageCursor(last.createdAt(), last.id())));
        assertThat(second).extracting(Note::title).containsExactly("n2", "n1", "n0");
    }

    @Test
    void readinessPingsDatabase() {
        assertThat(new DatabaseReadiness(dataSource).isReady()).isTrue();
    }
}
