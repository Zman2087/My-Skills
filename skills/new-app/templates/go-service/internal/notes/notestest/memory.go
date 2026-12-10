// Package notestest provides an in-memory notes.Repository for tests of the service and HTTP layers.
package notestest

import (
	"bytes"
	"context"
	"errors"
	"slices"
	"sync"

	"github.com/google/uuid"

	"placeholder.invalid/module/internal/notes"
)

// Memory is a concurrency-safe in-memory notes.Repository.
type Memory struct {
	mu    sync.Mutex
	notes map[uuid.UUID]notes.Note
	// Err, when set, is returned by every method (to test error paths).
	Err error
}

// NewMemory returns an empty repository.
func NewMemory() *Memory {
	return &Memory{notes: map[uuid.UUID]notes.Note{}}
}

var _ notes.Repository = (*Memory)(nil)

// Create stores n.
func (m *Memory) Create(_ context.Context, n notes.Note) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.Err != nil {
		return m.Err
	}
	if _, ok := m.notes[n.ID]; ok {
		return errors.New("duplicate id")
	}
	m.notes[n.ID] = n
	return nil
}

// Get returns the note or notes.ErrNotFound.
func (m *Memory) Get(_ context.Context, id uuid.UUID) (notes.Note, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.Err != nil {
		return notes.Note{}, m.Err
	}
	n, ok := m.notes[id]
	if !ok {
		return notes.Note{}, notes.ErrNotFound
	}
	return n, nil
}

// List mirrors the SQL ordering: created_at DESC, id DESC, strictly after the cursor.
func (m *Memory) List(_ context.Context, after *notes.Cursor, limit int) ([]notes.Note, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.Err != nil {
		return nil, m.Err
	}
	all := make([]notes.Note, 0, len(m.notes))
	for _, n := range m.notes {
		if after == nil || before(n, *after) {
			all = append(all, n)
		}
	}
	slices.SortFunc(all, func(a, b notes.Note) int {
		if c := b.CreatedAt.Compare(a.CreatedAt); c != 0 {
			return c
		}
		return bytes.Compare(b.ID[:], a.ID[:])
	})
	if len(all) > limit {
		all = all[:limit]
	}
	return all, nil
}

// before reports whether n sorts after the cursor position in newest-first order.
func before(n notes.Note, c notes.Cursor) bool {
	if !n.CreatedAt.Equal(c.CreatedAt) {
		return n.CreatedAt.Before(c.CreatedAt)
	}
	return bytes.Compare(n.ID[:], c.ID[:]) < 0
}

// Update replaces an existing note.
func (m *Memory) Update(_ context.Context, n notes.Note) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.Err != nil {
		return m.Err
	}
	if _, ok := m.notes[n.ID]; !ok {
		return notes.ErrNotFound
	}
	m.notes[n.ID] = n
	return nil
}

// Delete removes a note.
func (m *Memory) Delete(_ context.Context, id uuid.UUID) error {
	m.mu.Lock()
	defer m.mu.Unlock()
	if m.Err != nil {
		return m.Err
	}
	if _, ok := m.notes[id]; !ok {
		return notes.ErrNotFound
	}
	delete(m.notes, id)
	return nil
}
