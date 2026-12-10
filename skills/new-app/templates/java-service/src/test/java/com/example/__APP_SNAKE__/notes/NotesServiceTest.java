package com.example.{{APP_SNAKE}}.notes;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class NotesServiceTest {

    private final MutableClock clock = new MutableClock(Instant.parse("2026-01-01T00:00:00.123456789Z"));
    private InMemoryNotesRepository repository;
    private NotesService service;

    @BeforeEach
    void setUp() {
        repository = new InMemoryNotesRepository();
        service = new NotesService(repository, clock);
    }

    @Test
    void createStoresNoteWithUuidV7AndUtcTimestamps() {
        Note note = service.create("Title", null);

        assertThat(note.id().version()).isEqualTo(7);
        assertThat(note.body()).isEmpty();
        assertThat(note.createdAt()).isEqualTo(Instant.parse("2026-01-01T00:00:00.123456Z"));
        assertThat(note.updatedAt()).isEqualTo(note.createdAt());
        assertThat(service.get(note.id())).isEqualTo(note);
    }

    static Stream<Arguments> invalidNotes() {
        return Stream.of(
                Arguments.of(null, "ok", "title"),
                Arguments.of("", "ok", "title"),
                Arguments.of("   ", "ok", "title"),
                Arguments.of("x".repeat(201), "ok", "title"),
                Arguments.of("ok", "x".repeat(10_001), "body"));
    }

    @ParameterizedTest
    @MethodSource("invalidNotes")
    void createRejectsInvalidFields(String title, String body, String field) {
        assertThatThrownBy(() -> service.create(title, body))
                .isInstanceOfSatisfying(
                        ValidationException.class,
                        e -> assertThat(e.errors())
                                .extracting(ValidationException.FieldError::field)
                                .containsExactly(field));
    }

    @Test
    void createAcceptsBoundaryLengths() {
        Note note = service.create("x".repeat(200), "y".repeat(10_000));
        assertThat(note.title()).hasSize(200);
    }

    @Test
    void getUnknownIdIsNotFound() {
        assertThatThrownBy(() -> service.get(UUID.randomUUID())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void updateChangesOnlyGivenFieldsAndBumpsUpdatedAt() {
        Note note = service.create("Title", "Body");
        clock.advance(Duration.ofSeconds(5));

        Note updated = service.update(note.id(), new NotePatch(null, "New body"));

        assertThat(updated.title()).isEqualTo("Title");
        assertThat(updated.body()).isEqualTo("New body");
        assertThat(updated.createdAt()).isEqualTo(note.createdAt());
        assertThat(updated.updatedAt()).isAfter(note.updatedAt());
    }

    @Test
    void updateValidatesAndReportsNotFound() {
        Note note = service.create("Title", "Body");
        assertThatThrownBy(() -> service.update(note.id(), new NotePatch(" ", null)))
                .isInstanceOf(ValidationException.class);
        assertThatThrownBy(() -> service.update(UUID.randomUUID(), new NotePatch("t", null)))
                .isInstanceOf(NotFoundException.class);
    }

    @Test
    void deleteRemovesAndThenReportsNotFound() {
        Note note = service.create("Title", "");
        service.delete(note.id());
        assertThatThrownBy(() -> service.delete(note.id())).isInstanceOf(NotFoundException.class);
    }

    @Test
    void listPagesNewestFirstWithCursorRoundTrip() {
        List<UUID> created = new ArrayList<>();
        for (int i = 0; i < 5; i++) {
            created.add(service.create("note " + i, "").id());
            clock.advance(Duration.ofMillis(1));
        }

        List<UUID> seen = new ArrayList<>();
        String cursor = null;
        int pages = 0;
        do {
            NotesPage page = service.list(2, cursor);
            page.items().forEach(n -> seen.add(n.id()));
            cursor = page.nextCursor();
            pages++;
        } while (cursor != null);

        assertThat(pages).isEqualTo(3);
        assertThat(seen).containsExactlyElementsOf(created.reversed());
    }

    @Test
    void listUsesDefaultLimit() {
        for (int i = 0; i < 25; i++) {
            service.create("note " + i, "");
        }
        NotesPage page = service.list(null, null);
        assertThat(page.items()).hasSize(NotesService.DEFAULT_LIMIT);
        assertThat(page.nextCursor()).isNotNull();
    }

    @ParameterizedTest
    @MethodSource("invalidListArgs")
    void listRejectsBadLimitOrCursor(Integer limit, String cursor, String field) {
        assertThatThrownBy(() -> service.list(limit, cursor))
                .isInstanceOfSatisfying(
                        ValidationException.class,
                        e -> assertThat(e.errors())
                                .extracting(ValidationException.FieldError::field)
                                .containsExactly(field));
    }

    static Stream<Arguments> invalidListArgs() {
        return Stream.of(
                Arguments.of(0, null, "limit"),
                Arguments.of(101, null, "limit"),
                Arguments.of(10, "not-a-cursor!", "cursor"),
                Arguments.of(10, "bm8tc2VwYXJhdG9y", "cursor"));
    }

    @Test
    void cursorEncodesAndDecodes() {
        PageCursor cursor = new PageCursor(Instant.parse("2026-01-01T00:00:00.000001Z"), UUID.randomUUID());
        assertThat(PageCursor.decode(cursor.encode())).isEqualTo(cursor);
    }
}
