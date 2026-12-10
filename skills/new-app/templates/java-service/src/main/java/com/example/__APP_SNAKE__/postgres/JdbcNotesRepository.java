package com.example.{{APP_SNAKE}}.postgres;

import com.example.{{APP_SNAKE}}.notes.Note;
import com.example.{{APP_SNAKE}}.notes.NotePatch;
import com.example.{{APP_SNAKE}}.notes.NotesRepository;
import com.example.{{APP_SNAKE}}.notes.PageCursor;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Postgres implementation. Every statement uses bound parameters; no SQL is built from input. */
@Repository
public class JdbcNotesRepository implements NotesRepository {

    private static final String COLUMNS = "id, title, body, created_at, updated_at";

    private final JdbcClient jdbc;

    public JdbcNotesRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void insert(Note note) {
        jdbc.sql("INSERT INTO notes (" + COLUMNS + ") VALUES (:id, :title, :body, :createdAt, :updatedAt)")
                .param("id", note.id())
                .param("title", note.title())
                .param("body", note.body())
                .param("createdAt", utc(note.createdAt()))
                .param("updatedAt", utc(note.updatedAt()))
                .update();
    }

    @Override
    public Optional<Note> findById(UUID id) {
        return jdbc.sql("SELECT " + COLUMNS + " FROM notes WHERE id = :id")
                .param("id", id)
                .query(JdbcNotesRepository::mapRow)
                .optional();
    }

    @Override
    public List<Note> list(int limit, Optional<PageCursor> after) {
        if (after.isEmpty()) {
            return jdbc.sql("SELECT " + COLUMNS + " FROM notes ORDER BY created_at DESC, id DESC LIMIT :limit")
                    .param("limit", limit)
                    .query(JdbcNotesRepository::mapRow)
                    .list();
        }
        return jdbc.sql("SELECT " + COLUMNS + " FROM notes WHERE (created_at, id) < (:createdAt, :id)"
                        + " ORDER BY created_at DESC, id DESC LIMIT :limit")
                .param("createdAt", utc(after.get().createdAt()))
                .param("id", after.get().id())
                .param("limit", limit)
                .query(JdbcNotesRepository::mapRow)
                .list();
    }

    @Override
    public Optional<Note> update(UUID id, NotePatch patch, Instant updatedAt) {
        return jdbc.sql("UPDATE notes SET title = COALESCE(CAST(:title AS text), title),"
                        + " body = COALESCE(CAST(:body AS text), body), updated_at = :updatedAt"
                        + " WHERE id = :id RETURNING " + COLUMNS)
                .param("title", patch.title())
                .param("body", patch.body())
                .param("updatedAt", utc(updatedAt))
                .param("id", id)
                .query(JdbcNotesRepository::mapRow)
                .optional();
    }

    @Override
    public boolean delete(UUID id) {
        return jdbc.sql("DELETE FROM notes WHERE id = :id").param("id", id).update() > 0;
    }

    private static Note mapRow(ResultSet rs, int rowNum) throws SQLException {
        return new Note(
                rs.getObject("id", UUID.class),
                rs.getString("title"),
                rs.getString("body"),
                rs.getObject("created_at", OffsetDateTime.class).toInstant(),
                rs.getObject("updated_at", OffsetDateTime.class).toInstant());
    }

    private static OffsetDateTime utc(Instant instant) {
        return instant.atOffset(ZoneOffset.UTC);
    }
}
