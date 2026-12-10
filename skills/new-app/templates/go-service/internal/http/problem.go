// Package httpapi is the HTTP transport: routing, middleware, JSON handling and the mapping of
// domain errors to RFC 9457 problem details. It holds no business rules and no SQL.
package httpapi

import (
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"

	"placeholder.invalid/module/internal/notes"
)

// ProblemTypeValidation identifies 422 validation problems.
const ProblemTypeValidation = "https://example.com/problems/validation-error"

// Problem is an RFC 9457 problem details object.
type Problem struct {
	Type     string             `json:"type"`
	Title    string             `json:"title"`
	Status   int                `json:"status"`
	Detail   string             `json:"detail,omitempty"`
	Instance string             `json:"instance,omitempty"`
	Errors   []notes.FieldError `json:"errors,omitempty"`
}

// writeProblem writes a problem+json response. type is about:blank and title the standard status text.
func writeProblem(w http.ResponseWriter, r *http.Request, status int, detail string) {
	writeProblemValue(w, r, Problem{Type: "about:blank", Title: http.StatusText(status), Status: status, Detail: detail})
}

func writeValidationProblem(w http.ResponseWriter, r *http.Request, fields []notes.FieldError) {
	writeProblemValue(w, r, Problem{
		Type:   ProblemTypeValidation,
		Title:  "Validation failed",
		Status: http.StatusUnprocessableEntity,
		Detail: "One or more fields are invalid.",
		Errors: fields,
	})
}

func writeProblemValue(w http.ResponseWriter, r *http.Request, p Problem) {
	p.Instance = r.URL.Path
	w.Header().Set("Content-Type", "application/problem+json")
	w.Header().Del("Content-Length")
	w.WriteHeader(p.Status)
	_ = json.NewEncoder(w).Encode(p) // the client may have gone; nothing useful to do on error
}

// writeError maps an error from the service layer to a response. Unexpected errors are logged with
// the request ID and returned as a generic 500, never exposing internal details.
func writeError(w http.ResponseWriter, r *http.Request, log *slog.Logger, err error) {
	var ve *notes.ValidationError
	switch {
	case errors.As(err, &ve):
		writeValidationProblem(w, r, ve.Fields)
	case errors.Is(err, notes.ErrNotFound):
		writeProblem(w, r, http.StatusNotFound, "The note does not exist.")
	default:
		log.ErrorContext(r.Context(), "request failed", "error", err.Error(), "method", r.Method, "path", r.URL.Path)
		writeProblem(w, r, http.StatusInternalServerError, "An unexpected error occurred.")
	}
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v) // the client may have gone; nothing useful to do on error
}
