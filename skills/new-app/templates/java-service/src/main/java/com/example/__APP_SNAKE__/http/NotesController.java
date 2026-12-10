package com.example.{{APP_SNAKE}}.http;

import com.example.{{APP_SNAKE}}.http.NoteDtos.CreateNoteRequest;
import com.example.{{APP_SNAKE}}.http.NoteDtos.NoteResponse;
import com.example.{{APP_SNAKE}}.http.NoteDtos.NotesPageResponse;
import com.example.{{APP_SNAKE}}.http.NoteDtos.UpdateNoteRequest;
import com.example.{{APP_SNAKE}}.notes.NotFoundException;
import com.example.{{APP_SNAKE}}.notes.NotePatch;
import com.example.{{APP_SNAKE}}.notes.NotesService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** /v1/notes: parse input, call one service method, map the result. */
@RestController
@RequestMapping("/v1/notes")
class NotesController {

    private final NotesService service;

    NotesController(NotesService service) {
        this.service = service;
    }

    @GetMapping
    NotesPageResponse list(
            @RequestParam(name = "limit", required = false) Integer limit,
            @RequestParam(name = "cursor", required = false) String cursor) {
        return NotesPageResponse.from(service.list(limit, cursor));
    }

    @PostMapping
    ResponseEntity<NoteResponse> create(@Valid @RequestBody CreateNoteRequest request) {
        var note = service.create(request.title(), request.body());
        return ResponseEntity.created(URI.create("/v1/notes/" + note.id())).body(NoteResponse.from(note));
    }

    @GetMapping("/{id}")
    NoteResponse get(@PathVariable("id") String id) {
        return NoteResponse.from(service.get(parseId(id)));
    }

    @PatchMapping("/{id}")
    NoteResponse update(@PathVariable("id") String id, @Valid @RequestBody UpdateNoteRequest request) {
        var note = service.update(parseId(id), new NotePatch(request.title(), request.body()));
        return NoteResponse.from(note);
    }

    @DeleteMapping("/{id}")
    ResponseEntity<Void> delete(@PathVariable("id") String id) {
        service.delete(parseId(id));
        return ResponseEntity.noContent().build();
    }

    /** A malformed id can't name an existing note, so it is a 404 rather than a 400. */
    private static UUID parseId(String raw) {
        try {
            return UUID.fromString(raw);
        } catch (IllegalArgumentException e) {
            throw new NotFoundException("note " + raw + " not found");
        }
    }
}
