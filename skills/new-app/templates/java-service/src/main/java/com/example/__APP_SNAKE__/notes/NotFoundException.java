package com.example.{{APP_SNAKE}}.notes;

/** The requested resource does not exist. Mapped to 404. */
public class NotFoundException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public NotFoundException(String message) {
        super(message);
    }
}
