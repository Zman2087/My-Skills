package api

import (
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net/http"
	"strings"

	"placeholder.invalid/module/internal/notes"
)

// FieldError is one invalid field in a 422 problem.
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// ProblemError is an error response from the service (RFC 9457 problem details when the body
// is application/problem+json, otherwise just the status). errors.Is maps it to the notes
// sentinel errors: 404 -> ErrNotFound, 400/413/422 -> ErrInvalid, 401/403 -> ErrUnauthorized,
// 5xx -> ErrServer.
type ProblemError struct {
	Method    string       `json:"-"`
	Path      string       `json:"-"`
	RequestID string       `json:"-"`
	Type      string       `json:"type"`
	Title     string       `json:"title"`
	Status    int          `json:"status"`
	Detail    string       `json:"detail"`
	Instance  string       `json:"instance"`
	Errors    []FieldError `json:"errors"`
}

func (e *ProblemError) Error() string {
	var b strings.Builder
	title := e.Title
	if title == "" {
		title = http.StatusText(e.Status)
	}
	fmt.Fprintf(&b, "%s %s: %d %s", e.Method, e.Path, e.Status, title)
	if e.Detail != "" {
		fmt.Fprintf(&b, ": %s", e.Detail)
	}
	for _, f := range e.Errors {
		fmt.Fprintf(&b, "; %s: %s", f.Field, f.Message)
	}
	if e.Status >= 500 && e.RequestID != "" {
		fmt.Fprintf(&b, " (request id %s)", e.RequestID)
	}
	return b.String()
}

// Unwrap maps the HTTP status to a notes sentinel error.
func (e *ProblemError) Unwrap() error {
	switch e.Status {
	case http.StatusNotFound:
		return notes.ErrNotFound
	case http.StatusBadRequest, http.StatusRequestEntityTooLarge, http.StatusUnprocessableEntity:
		return notes.ErrInvalid
	case http.StatusUnauthorized, http.StatusForbidden:
		return notes.ErrUnauthorized
	}
	if e.Status >= 500 {
		return notes.ErrServer
	}
	return nil
}

// problemFromResponse reads an error response. A body that is not problem+json is ignored
// (proxies and load balancers send HTML error pages) and only the status is kept.
func problemFromResponse(resp *http.Response, method, path, reqID string) *ProblemError {
	p := &ProblemError{}
	if isProblemJSON(resp.Header.Get("Content-Type")) {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, maxProblemBytes))
		if err := json.Unmarshal(b, p); err != nil {
			p = &ProblemError{}
		}
	}
	p.Method, p.Path, p.RequestID = method, path, reqID
	p.Status = resp.StatusCode // trust the status line over the body
	return p
}

func isProblemJSON(contentType string) bool {
	mt, _, err := mime.ParseMediaType(contentType)
	return err == nil && (mt == "application/problem+json" || mt == "application/json")
}
