package notes

import (
	"context"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
)

// Service implements the notes use cases on top of a Repository.
type Service struct {
	repo  Repository
	now   func() time.Time
	newID func() (uuid.UUID, error)
}

// Option customises a Service (used by tests to fix the clock and IDs).
type Option func(*Service)

// WithClock sets the clock used for created_at/updated_at.
func WithClock(now func() time.Time) Option { return func(s *Service) { s.now = now } }

// WithIDGenerator sets the ID generator (UUIDv7 by default).
func WithIDGenerator(gen func() (uuid.UUID, error)) Option { return func(s *Service) { s.newID = gen } }

// NewService returns a Service backed by repo.
func NewService(repo Repository, opts ...Option) *Service {
	s := &Service{repo: repo, now: time.Now, newID: uuid.NewV7}
	for _, o := range opts {
		o(s)
	}
	return s
}

// CreateInput is the data needed to create a note.
type CreateInput struct {
	Title string
	Body  string
}

// UpdateInput is a partial update: nil fields are left unchanged.
type UpdateInput struct {
	Title *string
	Body  *string
}

// Page is one page of notes. NextCursor is "" on the last page.
type Page struct {
	Items      []Note
	NextCursor string
}

// Create validates the input and stores a new note.
func (s *Service) Create(ctx context.Context, in CreateInput) (Note, error) {
	var fields []FieldError
	fields = validateTitle(in.Title, fields)
	fields = validateBody(in.Body, fields)
	if len(fields) > 0 {
		return Note{}, &ValidationError{Fields: fields}
	}
	id, err := s.newID()
	if err != nil {
		return Note{}, fmt.Errorf("generate note id: %w", err)
	}
	now := s.timestamp()
	n := Note{ID: id, Title: in.Title, Body: in.Body, CreatedAt: now, UpdatedAt: now}
	if err := s.repo.Create(ctx, n); err != nil {
		return Note{}, fmt.Errorf("create note: %w", err)
	}
	return n, nil
}

// Get returns one note or ErrNotFound.
func (s *Service) Get(ctx context.Context, id uuid.UUID) (Note, error) {
	n, err := s.repo.Get(ctx, id)
	if err != nil {
		return Note{}, fmt.Errorf("get note: %w", err)
	}
	return n, nil
}

// List returns a page of notes, newest first. limit 0 means DefaultLimit; cursor "" means the first page.
func (s *Service) List(ctx context.Context, limit int, cursor string) (Page, error) {
	var fields []FieldError
	if limit == 0 {
		limit = DefaultLimit
	}
	if limit < 1 || limit > MaxLimit {
		fields = append(fields, FieldError{Field: "limit", Message: fmt.Sprintf("must be between 1 and %d", MaxLimit)})
	}
	var after *Cursor
	if cursor != "" {
		c, err := DecodeCursor(cursor)
		if err != nil {
			fields = append(fields, FieldError{Field: "cursor", Message: "is not a valid cursor"})
		} else {
			after = &c
		}
	}
	if len(fields) > 0 {
		return Page{}, &ValidationError{Fields: fields}
	}

	// Fetch one extra row to know whether another page exists.
	items, err := s.repo.List(ctx, after, limit+1)
	if err != nil {
		return Page{}, fmt.Errorf("list notes: %w", err)
	}
	page := Page{Items: items}
	if len(items) > limit {
		page.Items = items[:limit]
		last := page.Items[limit-1]
		page.NextCursor = EncodeCursor(Cursor{CreatedAt: last.CreatedAt, ID: last.ID})
	}
	return page, nil
}

// Update applies a partial update and returns the updated note.
func (s *Service) Update(ctx context.Context, id uuid.UUID, in UpdateInput) (Note, error) {
	var fields []FieldError
	if in.Title != nil {
		fields = validateTitle(*in.Title, fields)
	}
	if in.Body != nil {
		fields = validateBody(*in.Body, fields)
	}
	if len(fields) > 0 {
		return Note{}, &ValidationError{Fields: fields}
	}
	n, err := s.repo.Get(ctx, id)
	if err != nil {
		return Note{}, fmt.Errorf("update note: %w", err)
	}
	if in.Title != nil {
		n.Title = *in.Title
	}
	if in.Body != nil {
		n.Body = *in.Body
	}
	n.UpdatedAt = s.timestamp()
	if err := s.repo.Update(ctx, n); err != nil {
		return Note{}, fmt.Errorf("update note: %w", err)
	}
	return n, nil
}

// Delete removes a note or returns ErrNotFound.
func (s *Service) Delete(ctx context.Context, id uuid.UUID) error {
	if err := s.repo.Delete(ctx, id); err != nil {
		return fmt.Errorf("delete note: %w", err)
	}
	return nil
}

// timestamp is the current UTC time truncated to what Postgres stores, so values round-trip exactly.
func (s *Service) timestamp() time.Time {
	return s.now().UTC().Truncate(time.Microsecond)
}

func validateTitle(title string, fields []FieldError) []FieldError {
	switch n := utf8.RuneCountInString(title); {
	case strings.TrimSpace(title) == "":
		return append(fields, FieldError{Field: "title", Message: "is required"})
	case n > MaxTitleLen:
		return append(fields, FieldError{Field: "title", Message: fmt.Sprintf("must be at most %d characters", MaxTitleLen)})
	case !validText(title):
		return append(fields, FieldError{Field: "title", Message: "must be valid UTF-8 without NUL characters"})
	}
	return fields
}

func validateBody(body string, fields []FieldError) []FieldError {
	switch {
	case utf8.RuneCountInString(body) > MaxBodyLen:
		return append(fields, FieldError{Field: "body", Message: fmt.Sprintf("must be at most %d characters", MaxBodyLen)})
	case !validText(body):
		return append(fields, FieldError{Field: "body", Message: "must be valid UTF-8 without NUL characters"})
	}
	return fields
}

// validText rejects strings Postgres text columns cannot store.
func validText(s string) bool {
	return utf8.ValidString(s) && !strings.ContainsRune(s, 0)
}

type cursorJSON struct {
	CreatedAt time.Time `json:"t"`
	ID        uuid.UUID `json:"id"`
}

// EncodeCursor returns the opaque (base64url) form of c.
func EncodeCursor(c Cursor) string {
	// Marshalling a struct of a time and a UUID cannot fail.
	b, _ := json.Marshal(cursorJSON{CreatedAt: c.CreatedAt.UTC(), ID: c.ID})
	return base64.RawURLEncoding.EncodeToString(b)
}

// DecodeCursor parses a cursor produced by EncodeCursor.
func DecodeCursor(s string) (Cursor, error) {
	if len(s) > 256 {
		return Cursor{}, fmt.Errorf("cursor too long")
	}
	b, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil {
		return Cursor{}, fmt.Errorf("decode cursor: %w", err)
	}
	var c cursorJSON
	if err := json.Unmarshal(b, &c); err != nil {
		return Cursor{}, fmt.Errorf("decode cursor: %w", err)
	}
	if c.ID == uuid.Nil || c.CreatedAt.IsZero() {
		return Cursor{}, fmt.Errorf("decode cursor: missing fields")
	}
	return Cursor(c), nil
}
