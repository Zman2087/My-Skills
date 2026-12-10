package com.example.{{APP_SNAKE}}.notes;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.Base64;
import java.util.UUID;

/**
 * Keyset position {@code (created_at, id)} of the last item on a page. Clients see it only as an
 * opaque base64url string.
 */
public record PageCursor(Instant createdAt, UUID id) {

    public String encode() {
        String raw = createdAt + "|" + id;
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    /** Throws {@link IllegalArgumentException} when the string is not a cursor this service issued. */
    public static PageCursor decode(String encoded) {
        try {
            String raw = new String(Base64.getUrlDecoder().decode(encoded), StandardCharsets.UTF_8);
            int sep = raw.indexOf('|');
            if (sep < 0) {
                throw new IllegalArgumentException("malformed cursor");
            }
            return new PageCursor(Instant.parse(raw.substring(0, sep)), UUID.fromString(raw.substring(sep + 1)));
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("malformed cursor", e);
        }
    }
}
