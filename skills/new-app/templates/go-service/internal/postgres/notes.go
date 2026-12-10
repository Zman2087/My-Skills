package postgres

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"placeholder.invalid/module/internal/notes"
)

// NotesRepository stores notes in the notes table. All SQL is parameterised.
type NotesRepository struct {
	pool *pgxpool.Pool
}

var _ notes.Repository = (*NotesRepository)(nil)

// NewNotesRepository returns a repository using pool.
func NewNotesRepository(pool *pgxpool.Pool) *NotesRepository {
	return &NotesRepository{pool: pool}
}

const noteColumns = "id, title, body, created_at, updated_at"

// Create inserts a note.
func (r *NotesRepository) Create(ctx context.Context, n notes.Note) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO notes (`+noteColumns+`) VALUES ($1, $2, $3, $4, $5)`,
		n.ID, n.Title, n.Body, n.CreatedAt, n.UpdatedAt)
	if err != nil {
		return fmt.Errorf("insert note: %w", err)
	}
	return nil
}

// Get returns a note or notes.ErrNotFound.
func (r *NotesRepository) Get(ctx context.Context, id uuid.UUID) (notes.Note, error) {
	rows, err := r.pool.Query(ctx, `SELECT `+noteColumns+` FROM notes WHERE id = $1`, id)
	if err != nil {
		return notes.Note{}, fmt.Errorf("select note: %w", err)
	}
	n, err := pgx.CollectExactlyOneRow(rows, scanNote)
	if errors.Is(err, pgx.ErrNoRows) {
		return notes.Note{}, notes.ErrNotFound
	}
	if err != nil {
		return notes.Note{}, fmt.Errorf("select note: %w", err)
	}
	return n, nil
}

// List returns up to limit notes, newest first, strictly after the cursor.
// It uses the ix_notes_created_at_id index (keyset pagination, no OFFSET).
func (r *NotesRepository) List(ctx context.Context, after *notes.Cursor, limit int) ([]notes.Note, error) {
	var (
		rows pgx.Rows
		err  error
	)
	if after == nil {
		rows, err = r.pool.Query(ctx,
			`SELECT `+noteColumns+` FROM notes ORDER BY created_at DESC, id DESC LIMIT $1`, limit)
	} else {
		rows, err = r.pool.Query(ctx,
			`SELECT `+noteColumns+` FROM notes WHERE (created_at, id) < ($1, $2)
			 ORDER BY created_at DESC, id DESC LIMIT $3`,
			after.CreatedAt, after.ID, limit)
	}
	if err != nil {
		return nil, fmt.Errorf("list notes: %w", err)
	}
	items, err := pgx.CollectRows(rows, scanNote)
	if err != nil {
		return nil, fmt.Errorf("list notes: %w", err)
	}
	return items, nil
}

// Update overwrites title, body and updated_at.
func (r *NotesRepository) Update(ctx context.Context, n notes.Note) error {
	tag, err := r.pool.Exec(ctx,
		`UPDATE notes SET title = $2, body = $3, updated_at = $4 WHERE id = $1`,
		n.ID, n.Title, n.Body, n.UpdatedAt)
	if err != nil {
		return fmt.Errorf("update note: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return notes.ErrNotFound
	}
	return nil
}

// Delete removes a note.
func (r *NotesRepository) Delete(ctx context.Context, id uuid.UUID) error {
	tag, err := r.pool.Exec(ctx, `DELETE FROM notes WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("delete note: %w", err)
	}
	if tag.RowsAffected() == 0 {
		return notes.ErrNotFound
	}
	return nil
}

func scanNote(row pgx.CollectableRow) (notes.Note, error) {
	var n notes.Note
	if err := row.Scan(&n.ID, &n.Title, &n.Body, &n.CreatedAt, &n.UpdatedAt); err != nil {
		return notes.Note{}, fmt.Errorf("scan note: %w", err)
	}
	n.CreatedAt = n.CreatedAt.UTC()
	n.UpdatedAt = n.UpdatedAt.UTC()
	return n, nil
}
