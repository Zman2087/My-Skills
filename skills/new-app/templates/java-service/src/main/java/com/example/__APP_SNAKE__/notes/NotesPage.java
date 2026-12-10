package com.example.{{APP_SNAKE}}.notes;

import java.util.List;

/** One page of notes, newest first; {@code nextCursor} is {@code null} on the last page. */
public record NotesPage(List<Note> items, String nextCursor) {
    public NotesPage {
        items = List.copyOf(items);
    }
}
