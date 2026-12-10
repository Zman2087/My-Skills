package com.example.{{APP_SNAKE}}.http;

import com.example.{{APP_SNAKE}}.notes.Note;
import com.example.{{APP_SNAKE}}.notes.NotesPage;
import com.example.{{APP_SNAKE}}.notes.NotesService;
import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** Request and response bodies. Bean Validation rejects obviously bad input at the edge. */
final class NoteDtos {

    private NoteDtos() {}

    record CreateNoteRequest(
            @NotBlank(message = "must not be blank")
            @Size(max = NotesService.TITLE_MAX, message = "must be at most 200 characters")
            String title,

            @Size(max = NotesService.BODY_MAX, message = "must be at most 10000 characters")
            String body) {}

    record UpdateNoteRequest(
            @Size(min = 1, max = NotesService.TITLE_MAX, message = "must be between 1 and 200 characters")
            String title,

            @Size(max = NotesService.BODY_MAX, message = "must be at most 10000 characters")
            String body) {}

    record NoteResponse(
            String id,
            String title,
            String body,
            @JsonProperty("created_at") String createdAt,
            @JsonProperty("updated_at") String updatedAt) {

        static NoteResponse from(Note note) {
            return new NoteResponse(
                    note.id().toString(),
                    note.title(),
                    note.body(),
                    note.createdAt().toString(),
                    note.updatedAt().toString());
        }
    }

    record NotesPageResponse(
            List<NoteResponse> items,
            @JsonProperty("next_cursor") String nextCursor) {

        static NotesPageResponse from(NotesPage page) {
            return new NotesPageResponse(
                    page.items().stream().map(NoteResponse::from).toList(), page.nextCursor());
        }
    }
}
