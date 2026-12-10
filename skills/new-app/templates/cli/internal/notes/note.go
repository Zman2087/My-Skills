// Package notes holds the client-side notes domain: the Note type, the rules a note must meet
// before it is sent, and the Client port that the api package implements over HTTP.
// It has no HTTP, terminal or flag imports.
package notes

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"
)

// Limits on note fields, in Unicode code points (the same rules the service enforces).
const (
	MaxTitleLen = 200
	MaxBodyLen  = 10_000
)

// Page size limits for List.
const (
	DefaultLimit = 20
	MaxLimit     = 100
)

// Errors a Client returns, checked with errors.Is. Implementations wrap them with detail.
var (
	// ErrNotFound means the note does not exist.
	ErrNotFound = errors.New("note not found")
	// ErrInvalid means the service rejected the input (validation failed or malformed request).
	ErrInvalid = errors.New("invalid input")
	// ErrUnauthorized means the service refused the credentials (missing, wrong or expired token).
	ErrUnauthorized = errors.New("not authorized")
	// ErrUnreachable means the service could not be reached (connection refused, DNS, TLS).
	ErrUnreachable = errors.New("service unreachable")
	// ErrTimeout means the service did not answer in time.
	ErrTimeout = errors.New("service timed out")
	// ErrServer means the service failed (5xx).
	ErrServer = errors.New("service error")
)

// Note is a single note as the service returns it.
type Note struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// Page is one page of a listing. NextCursor is nil on the last page.
type Page struct {
	Items      []Note  `json:"items"`
	NextCursor *string `json:"next_cursor"`
}

// Draft is the input for a new note.
type Draft struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

// Patch is a partial update: nil fields are left unchanged.
type Patch struct {
	Title *string `json:"title,omitempty"`
	Body  *string `json:"body,omitempty"`
}

// Version is the service's build information.
type Version struct {
	Version string `json:"version"`
	Commit  string `json:"commit"`
}

// Client is the port to the notes service. Implementations return errors that match the
// sentinel errors above with errors.Is, and pass context cancellation through unchanged.
type Client interface {
	List(ctx context.Context, limit int, cursor string) (Page, error)
	Get(ctx context.Context, id string) (Note, error)
	Create(ctx context.Context, d Draft) (Note, error)
	Update(ctx context.Context, id string, p Patch) (Note, error)
	Delete(ctx context.Context, id string) error
	Version(ctx context.Context) (Version, error)
}

// ValidationError lists every field that breaks a rule, so the user can fix them all at once.
type ValidationError struct {
	Fields []string
}

func (e *ValidationError) Error() string { return strings.Join(e.Fields, "; ") }

// Unwrap makes errors.Is(err, ErrInvalid) true.
func (e *ValidationError) Unwrap() error { return ErrInvalid }

// Validate checks a draft against the service's rules before it is sent.
func (d Draft) Validate() error {
	var fields []string
	fields = appendTitleErr(fields, d.Title)
	fields = appendBodyErr(fields, d.Body)
	return validation(fields)
}

// Validate checks a patch: at least one field, and every given field within the rules.
func (p Patch) Validate() error {
	if p.Title == nil && p.Body == nil {
		return &ValidationError{Fields: []string{"nothing to update: give a new title or body"}}
	}
	var fields []string
	if p.Title != nil {
		fields = appendTitleErr(fields, *p.Title)
	}
	if p.Body != nil {
		fields = appendBodyErr(fields, *p.Body)
	}
	return validation(fields)
}

func appendTitleErr(fields []string, title string) []string {
	switch n := utf8.RuneCountInString(title); {
	case strings.TrimSpace(title) == "":
		return append(fields, "title must not be empty")
	case n > MaxTitleLen:
		return append(fields, fmt.Sprintf("title is %d characters; the maximum is %d", n, MaxTitleLen))
	}
	return fields
}

func appendBodyErr(fields []string, body string) []string {
	if n := utf8.RuneCountInString(body); n > MaxBodyLen {
		return append(fields, fmt.Sprintf("body is %d characters; the maximum is %d", n, MaxBodyLen))
	}
	return fields
}

func validation(fields []string) error {
	if len(fields) == 0 {
		return nil
	}
	return &ValidationError{Fields: fields}
}

// ValidID reports whether id is safe to put in a URL path: 1-64 letters, digits or hyphens.
// The service decides whether such a note exists.
func ValidID(id string) bool {
	if id == "" || len(id) > 64 {
		return false
	}
	for _, r := range id {
		switch {
		case r >= 'a' && r <= 'z', r >= 'A' && r <= 'Z', r >= '0' && r <= '9', r == '-':
		default:
			return false
		}
	}
	return true
}
