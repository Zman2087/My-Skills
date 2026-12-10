package com.example.{{APP_SNAKE}}.notes;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** Business rules for notes. The single source of truth for what a valid note is. */
@Service
public class NotesService {

    public static final int TITLE_MAX = 200;
    public static final int BODY_MAX = 10_000;
    public static final int DEFAULT_LIMIT = 20;
    public static final int MAX_LIMIT = 100;

    private final NotesRepository repository;
    private final Clock clock;

    public NotesService(NotesRepository repository, Clock clock) {
        this.repository = repository;
        this.clock = clock;
    }

    public Note create(String title, String body) {
        List<ValidationException.FieldError> errors = new ArrayList<>();
        validateTitle(title, errors);
        validateBody(body, errors);
        throwIfAny(errors);
        Instant now = now();
        Note note = new Note(UuidV7.generate(clock), title, body == null ? "" : body, now, now);
        repository.insert(note);
        return note;
    }

    public Note get(UUID id) {
        return repository.findById(id).orElseThrow(() -> notFound(id));
    }

    public NotesPage list(Integer limit, String cursor) {
        List<ValidationException.FieldError> errors = new ArrayList<>();
        int size = limit == null ? DEFAULT_LIMIT : limit;
        if (size < 1 || size > MAX_LIMIT) {
            errors.add(new ValidationException.FieldError("limit", "must be between 1 and " + MAX_LIMIT));
        }
        Optional<PageCursor> after = Optional.empty();
        if (cursor != null && !cursor.isEmpty()) {
            try {
                after = Optional.of(PageCursor.decode(cursor));
            } catch (IllegalArgumentException e) {
                errors.add(new ValidationException.FieldError("cursor", "is not a valid cursor"));
            }
        }
        throwIfAny(errors);
        List<Note> rows = repository.list(size + 1, after);
        if (rows.size() <= size) {
            return new NotesPage(rows, null);
        }
        List<Note> page = rows.subList(0, size);
        Note last = page.get(size - 1);
        return new NotesPage(page, new PageCursor(last.createdAt(), last.id()).encode());
    }

    public Note update(UUID id, NotePatch patch) {
        List<ValidationException.FieldError> errors = new ArrayList<>();
        if (patch.title() != null) {
            validateTitle(patch.title(), errors);
        }
        validateBody(patch.body(), errors);
        throwIfAny(errors);
        return repository.update(id, patch, now()).orElseThrow(() -> notFound(id));
    }

    public void delete(UUID id) {
        if (!repository.delete(id)) {
            throw notFound(id);
        }
    }

    private static void validateTitle(String title, List<ValidationException.FieldError> errors) {
        if (title == null || title.isBlank()) {
            errors.add(new ValidationException.FieldError("title", "must not be blank"));
        } else if (title.length() > TITLE_MAX) {
            errors.add(new ValidationException.FieldError("title", "must be at most " + TITLE_MAX + " characters"));
        }
    }

    private static void validateBody(String body, List<ValidationException.FieldError> errors) {
        if (body != null && body.length() > BODY_MAX) {
            errors.add(new ValidationException.FieldError("body", "must be at most " + BODY_MAX + " characters"));
        }
    }

    private static void throwIfAny(List<ValidationException.FieldError> errors) {
        if (!errors.isEmpty()) {
            throw new ValidationException(errors);
        }
    }

    private static NotFoundException notFound(UUID id) {
        return new NotFoundException("note " + id + " not found");
    }

    /** Postgres stores microseconds; truncating keeps cursors exact after a round trip. */
    private Instant now() {
        return clock.instant().truncatedTo(ChronoUnit.MICROS);
    }
}
