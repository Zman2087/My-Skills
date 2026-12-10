package notes_test

import (
	"context"
	"errors"
	"strings"
	"testing"

	"placeholder.invalid/module/internal/notes"
)

func ptr(s string) *string { return &s }

func TestDraftValidate(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name  string
		draft notes.Draft
		want  []string // substrings of the error; nil = valid
	}{
		{"valid", notes.Draft{Title: "Groceries", Body: "Milk"}, nil},
		{"max lengths", notes.Draft{Title: strings.Repeat("é", notes.MaxTitleLen), Body: strings.Repeat("x", notes.MaxBodyLen)}, nil},
		{"empty title", notes.Draft{}, []string{"title must not be empty"}},
		{"blank title", notes.Draft{Title: "  \t"}, []string{"title must not be empty"}},
		{"long title", notes.Draft{Title: strings.Repeat("x", notes.MaxTitleLen+1)}, []string{"title is 201 characters"}},
		{"everything wrong", notes.Draft{Body: strings.Repeat("x", notes.MaxBodyLen+1)}, []string{"title must not be empty", "body is 10001 characters"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			assertValidation(t, tt.draft.Validate(), tt.want)
		})
	}
}

func TestPatchValidate(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name  string
		patch notes.Patch
		want  []string
	}{
		{"title only", notes.Patch{Title: ptr("New")}, nil},
		{"clear body", notes.Patch{Body: ptr("")}, nil},
		{"nothing", notes.Patch{}, []string{"nothing to update"}},
		{"empty title", notes.Patch{Title: ptr("")}, []string{"title must not be empty"}},
		{"long body", notes.Patch{Body: ptr(strings.Repeat("x", notes.MaxBodyLen+1))}, []string{"body is"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			assertValidation(t, tt.patch.Validate(), tt.want)
		})
	}
}

func assertValidation(t *testing.T, err error, want []string) {
	t.Helper()
	if want == nil {
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		return
	}
	var ve *notes.ValidationError
	if !errors.As(err, &ve) || !errors.Is(err, notes.ErrInvalid) {
		t.Fatalf("err = %v, want a ValidationError matching ErrInvalid", err)
	}
	for _, w := range want {
		if !strings.Contains(err.Error(), w) {
			t.Errorf("err = %q, want it to contain %q", err, w)
		}
	}
}

func TestValidID(t *testing.T) {
	t.Parallel()
	for id, want := range map[string]bool{
		"01960000-0000-7000-8000-000000000001": true,
		"abc":                                  true,
		"":                                     false,
		"../etc":                               false,
		"a b":                                  false,
		"a/b":                                  false,
		"id?x=1":                               false,
		strings.Repeat("a", 64):                true,
		strings.Repeat("a", 65):                false,
	} {
		if got := notes.ValidID(id); got != want {
			t.Errorf("ValidID(%q) = %v, want %v", id, got, want)
		}
	}
}

// pagedLister serves fixed pages keyed by cursor ("" is the first page).
type pagedLister struct {
	pages map[string]notes.Page
	err   error
	calls []string
}

func (l *pagedLister) List(_ context.Context, _ int, cursor string) (notes.Page, error) {
	l.calls = append(l.calls, cursor)
	if l.err != nil {
		return notes.Page{}, l.err
	}
	return l.pages[cursor], nil
}

func TestListAll(t *testing.T) {
	t.Parallel()
	l := &pagedLister{pages: map[string]notes.Page{
		"":   {Items: []notes.Note{{ID: "3"}, {ID: "2"}}, NextCursor: ptr("c1")},
		"c1": {Items: []notes.Note{{ID: "1"}}, NextCursor: nil},
	}}
	got, err := notes.ListAll(t.Context(), l, 2)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 || got[0].ID != "3" || got[2].ID != "1" {
		t.Errorf("ListAll() = %+v", got)
	}
	if strings.Join(l.calls, ",") != ",c1" {
		t.Errorf("cursors requested = %q", l.calls)
	}
}

func TestListAllStopsOnCursorLoop(t *testing.T) {
	t.Parallel()
	l := &pagedLister{pages: map[string]notes.Page{
		"":   {Items: []notes.Note{{ID: "2"}}, NextCursor: ptr("c1")},
		"c1": {Items: []notes.Note{{ID: "1"}}, NextCursor: ptr("c1")},
	}}
	if _, err := notes.ListAll(t.Context(), l, 1); err == nil || !strings.Contains(err.Error(), "same page cursor") {
		t.Fatalf("err = %v, want a cursor loop error", err)
	}
}

func TestListAllPassesErrorsThrough(t *testing.T) {
	t.Parallel()
	l := &pagedLister{err: notes.ErrUnauthorized}
	if _, err := notes.ListAll(t.Context(), l, 1); !errors.Is(err, notes.ErrUnauthorized) {
		t.Fatalf("err = %v", err)
	}
}
