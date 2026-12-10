// Package notes holds the notes domain: the Note type, its business rules (Service)
// and the storage port (Repository) that the postgres package implements.
package notes

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
)

// Limits on note fields, in Unicode code points.
const (
	MaxTitleLen = 200
	MaxBodyLen  = 10_000
)

// Page size limits for List.
const (
	DefaultLimit = 20
	MaxLimit     = 100
)

// Note is a single note. Times are UTC with microsecond precision (what Postgres stores).
type Note struct {
	ID        uuid.UUID
	Title     string
	Body      string
	CreatedAt time.Time
	UpdatedAt time.Time
}

// ErrNotFound is returned when a note does not exist.
var ErrNotFound = errors.New("note not found")

// FieldError describes why one input field is invalid.
type FieldError struct {
	Field   string `json:"field"`
	Message string `json:"message"`
}

// ValidationError is returned when input breaks a business rule. It lists every invalid field.
type ValidationError struct {
	Fields []FieldError
}

func (e *ValidationError) Error() string {
	parts := make([]string, len(e.Fields))
	for i, f := range e.Fields {
		parts[i] = fmt.Sprintf("%s: %s", f.Field, f.Message)
	}
	return "validation failed: " + strings.Join(parts, "; ")
}

// Cursor is the position after which the next page starts (keyset pagination on created_at, id).
type Cursor struct {
	CreatedAt time.Time
	ID        uuid.UUID
}

// Repository is the storage port. Implementations return ErrNotFound for missing notes.
type Repository interface {
	Create(ctx context.Context, n Note) error
	Get(ctx context.Context, id uuid.UUID) (Note, error)
	// List returns up to limit notes ordered newest first (created_at DESC, id DESC),
	// starting strictly after the cursor when it is not nil.
	List(ctx context.Context, after *Cursor, limit int) ([]Note, error)
	Update(ctx context.Context, n Note) error
	Delete(ctx context.Context, id uuid.UUID) error
}
