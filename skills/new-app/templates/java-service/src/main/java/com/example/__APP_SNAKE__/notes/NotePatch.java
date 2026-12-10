package com.example.{{APP_SNAKE}}.notes;

/** Partial update: a {@code null} field is left unchanged. */
public record NotePatch(String title, String body) {}
