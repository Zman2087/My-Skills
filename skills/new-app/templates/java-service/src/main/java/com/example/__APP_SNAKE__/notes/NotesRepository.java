package com.example.{{APP_SNAKE}}.notes;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Storage for notes. Implemented in the repository layer; faked in service tests. */
public interface NotesRepository {

    void insert(Note note);

    Optional<Note> findById(UUID id);

    /** Up to {@code limit} notes ordered by (created_at, id) descending, strictly after {@code after}. */
    List<Note> list(int limit, Optional<PageCursor> after);

    /** Applies the non-null fields of {@code patch}; empty when the note does not exist. */
    Optional<Note> update(UUID id, NotePatch patch, Instant updatedAt);

    /** Returns {@code false} when the note does not exist. */
    boolean delete(UUID id);
}
