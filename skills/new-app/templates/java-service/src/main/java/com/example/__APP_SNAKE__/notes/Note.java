package com.example.{{APP_SNAKE}}.notes;

import java.time.Instant;
import java.util.UUID;

/** A note as the domain sees it. */
public record Note(UUID id, String title, String body, Instant createdAt, Instant updatedAt) {}
