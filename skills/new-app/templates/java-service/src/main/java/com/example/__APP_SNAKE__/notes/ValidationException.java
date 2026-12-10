package com.example.{{APP_SNAKE}}.notes;

import java.util.List;

/** Input broke a business rule. Mapped to 422 with one entry per field. */
public class ValidationException extends RuntimeException {
    private static final long serialVersionUID = 1L;

    /** One invalid field and why. */
    public record FieldError(String field, String message) {}

    private final transient List<FieldError> errors;

    public ValidationException(List<FieldError> errors) {
        super("validation failed");
        this.errors = List.copyOf(errors);
    }

    public List<FieldError> errors() {
        return errors;
    }
}
