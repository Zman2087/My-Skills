package com.example.{{APP_SNAKE}}.notes;

import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Fake repository with the same ordering and cursor semantics as the Postgres one. */
public class InMemoryNotesRepository implements NotesRepository {

    private static final Comparator<Note> NEWEST_FIRST =
            Comparator.comparing(Note::createdAt).thenComparing(Note::id).reversed();

    private final Map<UUID, Note> notes = new ConcurrentHashMap<>();

    @Override
    public void insert(Note note) {
        notes.put(note.id(), note);
    }

    @Override
    public Optional<Note> findById(UUID id) {
        return Optional.ofNullable(notes.get(id));
    }

    @Override
    public List<Note> list(int limit, Optional<PageCursor> after) {
        return notes.values().stream()
                .sorted(NEWEST_FIRST)
                .filter(n -> after.map(c -> isBefore(n, c)).orElse(true))
                .limit(limit)
                .toList();
    }

    private static boolean isBefore(Note n, PageCursor c) {
        int byTime = n.createdAt().compareTo(c.createdAt());
        return byTime < 0 || (byTime == 0 && n.id().compareTo(c.id()) < 0);
    }

    @Override
    public Optional<Note> update(UUID id, NotePatch patch, Instant updatedAt) {
        return Optional.ofNullable(notes.computeIfPresent(
                id,
                (key, n) -> new Note(
                        n.id(),
                        patch.title() != null ? patch.title() : n.title(),
                        patch.body() != null ? patch.body() : n.body(),
                        n.createdAt(),
                        updatedAt)));
    }

    @Override
    public boolean delete(UUID id) {
        return notes.remove(id) != null;
    }

    public void clear() {
        notes.clear();
    }
}
