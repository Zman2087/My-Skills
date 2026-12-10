package notes_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/google/uuid"

	"placeholder.invalid/module/internal/notes"
	"placeholder.invalid/module/internal/notes/notestest"
)

// fixedClock returns a clock that advances one second per call, starting at a fixed instant.
func fixedClock() func() time.Time {
	t := time.Date(2026, 1, 2, 3, 4, 5, 123456789, time.UTC)
	return func() time.Time {
		t = t.Add(time.Second)
		return t
	}
}

func newService(t *testing.T) (*notes.Service, *notestest.Memory) {
	t.Helper()
	repo := notestest.NewMemory()
	return notes.NewService(repo, notes.WithClock(fixedClock())), repo
}

func ptr(s string) *string { return &s }

func fieldNames(t *testing.T, err error) []string {
	t.Helper()
	var ve *notes.ValidationError
	if !errors.As(err, &ve) {
		t.Fatalf("expected *ValidationError, got %v", err)
	}
	names := make([]string, len(ve.Fields))
	for i, f := range ve.Fields {
		names[i] = f.Field
	}
	return names
}

func TestCreate(t *testing.T) {
	svc, _ := newService(t)
	ctx := context.Background()
	n, err := svc.Create(ctx, notes.CreateInput{Title: "Hello", Body: "World"})
	if err != nil {
		t.Fatalf("Create: %v", err)
	}
	if n.ID.Version() != 7 {
		t.Errorf("id version = %d, want 7", n.ID.Version())
	}
	if n.CreatedAt != n.UpdatedAt || n.CreatedAt.Nanosecond()%1000 != 0 || n.CreatedAt.Location() != time.UTC {
		t.Errorf("timestamps not UTC microseconds: %v / %v", n.CreatedAt, n.UpdatedAt)
	}
	got, err := svc.Get(ctx, n.ID)
	if err != nil || got != n {
		t.Errorf("Get = %+v, %v; want %+v", got, err, n)
	}
}

func TestCreateValidation(t *testing.T) {
	tests := []struct {
		name string
		in   notes.CreateInput
		want []string
	}{
		{"empty title", notes.CreateInput{Title: ""}, []string{"title"}},
		{"blank title", notes.CreateInput{Title: "   "}, []string{"title"}},
		{"long title", notes.CreateInput{Title: strings.Repeat("a", notes.MaxTitleLen+1)}, []string{"title"}},
		{"long body", notes.CreateInput{Title: "ok", Body: strings.Repeat("b", notes.MaxBodyLen+1)}, []string{"body"}},
		{"nul in title", notes.CreateInput{Title: "a\x00b"}, []string{"title"}},
		{"bad utf8 body", notes.CreateInput{Title: "ok", Body: "\xff"}, []string{"body"}},
		{"both", notes.CreateInput{Title: "", Body: strings.Repeat("b", notes.MaxBodyLen+1)}, []string{"title", "body"}},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			svc, _ := newService(t)
			_, err := svc.Create(context.Background(), tc.in)
			if got := fieldNames(t, err); strings.Join(got, ",") != strings.Join(tc.want, ",") {
				t.Errorf("fields = %v, want %v", got, tc.want)
			}
			if !strings.Contains(err.Error(), "validation failed") {
				t.Errorf("Error() = %q", err.Error())
			}
		})
	}
}

func TestCreateBoundaries(t *testing.T) {
	svc, _ := newService(t)
	// Limits count characters, not bytes.
	_, err := svc.Create(context.Background(), notes.CreateInput{
		Title: strings.Repeat("é", notes.MaxTitleLen),
		Body:  strings.Repeat("ü", notes.MaxBodyLen),
	})
	if err != nil {
		t.Fatalf("max-length multibyte note rejected: %v", err)
	}
}

func TestCreateErrors(t *testing.T) {
	ctx := context.Background()
	repo := notestest.NewMemory()
	idErr := errors.New("entropy exhausted")
	svc := notes.NewService(repo, notes.WithIDGenerator(func() (uuid.UUID, error) { return uuid.Nil, idErr }))
	if _, err := svc.Create(ctx, notes.CreateInput{Title: "x"}); !errors.Is(err, idErr) {
		t.Errorf("id error not wrapped: %v", err)
	}
	repoErr := errors.New("db down")
	repo.Err = repoErr
	svc = notes.NewService(repo)
	if _, err := svc.Create(ctx, notes.CreateInput{Title: "x"}); !errors.Is(err, repoErr) {
		t.Errorf("repo error not wrapped: %v", err)
	}
	if _, err := svc.List(ctx, 0, ""); !errors.Is(err, repoErr) {
		t.Errorf("list error not wrapped: %v", err)
	}
}

func TestNotFound(t *testing.T) {
	svc, _ := newService(t)
	ctx := context.Background()
	id := uuid.Must(uuid.NewV7())
	if _, err := svc.Get(ctx, id); !errors.Is(err, notes.ErrNotFound) {
		t.Errorf("Get: %v", err)
	}
	if _, err := svc.Update(ctx, id, notes.UpdateInput{Title: ptr("x")}); !errors.Is(err, notes.ErrNotFound) {
		t.Errorf("Update: %v", err)
	}
	if err := svc.Delete(ctx, id); !errors.Is(err, notes.ErrNotFound) {
		t.Errorf("Delete: %v", err)
	}
}

func TestUpdate(t *testing.T) {
	svc, _ := newService(t)
	ctx := context.Background()
	n, err := svc.Create(ctx, notes.CreateInput{Title: "t", Body: "b"})
	if err != nil {
		t.Fatal(err)
	}

	got, err := svc.Update(ctx, n.ID, notes.UpdateInput{Body: ptr("new body")})
	if err != nil {
		t.Fatalf("Update: %v", err)
	}
	if got.Title != "t" || got.Body != "new body" || !got.UpdatedAt.After(n.UpdatedAt) || got.CreatedAt != n.CreatedAt {
		t.Errorf("partial update wrong: %+v", got)
	}

	got, err = svc.Update(ctx, n.ID, notes.UpdateInput{Title: ptr("new title")})
	if err != nil || got.Title != "new title" || got.Body != "new body" {
		t.Errorf("title update wrong: %+v, %v", got, err)
	}

	_, err = svc.Update(ctx, n.ID, notes.UpdateInput{Title: ptr(""), Body: ptr(strings.Repeat("x", notes.MaxBodyLen+1))})
	if names := fieldNames(t, err); len(names) != 2 {
		t.Errorf("fields = %v", names)
	}
}

func TestDelete(t *testing.T) {
	svc, _ := newService(t)
	ctx := context.Background()
	n, err := svc.Create(ctx, notes.CreateInput{Title: "t"})
	if err != nil {
		t.Fatal(err)
	}
	if err := svc.Delete(ctx, n.ID); err != nil {
		t.Fatalf("Delete: %v", err)
	}
	if _, err := svc.Get(ctx, n.ID); !errors.Is(err, notes.ErrNotFound) {
		t.Errorf("still there: %v", err)
	}
}

func TestListPagination(t *testing.T) {
	svc, _ := newService(t)
	ctx := context.Background()
	var created []notes.Note
	for i := range 5 {
		n, err := svc.Create(ctx, notes.CreateInput{Title: strings.Repeat("n", i+1)})
		if err != nil {
			t.Fatal(err)
		}
		created = append(created, n)
	}

	var seen []notes.Note
	cursor := ""
	for pages := 0; ; pages++ {
		if pages > 5 {
			t.Fatal("pagination did not terminate")
		}
		page, err := svc.List(ctx, 2, cursor)
		if err != nil {
			t.Fatalf("List: %v", err)
		}
		seen = append(seen, page.Items...)
		if page.NextCursor == "" {
			break
		}
		cursor = page.NextCursor
	}
	if len(seen) != len(created) {
		t.Fatalf("saw %d notes, want %d", len(seen), len(created))
	}
	for i, n := range seen { // newest first
		if want := created[len(created)-1-i]; n.ID != want.ID {
			t.Errorf("item %d = %s, want %s", i, n.Title, want.Title)
		}
	}

	page, err := svc.List(ctx, 0, "")
	if err != nil || len(page.Items) != 5 || page.NextCursor != "" {
		t.Errorf("default limit page = %d items, cursor %q, err %v", len(page.Items), page.NextCursor, err)
	}
}

func TestListValidation(t *testing.T) {
	svc, _ := newService(t)
	tests := []struct {
		name   string
		limit  int
		cursor string
		want   string
	}{
		{"limit too big", notes.MaxLimit + 1, "", "limit"},
		{"limit negative", -1, "", "limit"},
		{"cursor not base64", 10, "!!!", "cursor"},
		{"cursor not json", 10, "bm9wZQ", "cursor"},
		{"cursor empty json", 10, "e30", "cursor"},
		{"cursor too long", 10, strings.Repeat("A", 300), "cursor"},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			_, err := svc.List(context.Background(), tc.limit, tc.cursor)
			if got := fieldNames(t, err); len(got) != 1 || got[0] != tc.want {
				t.Errorf("fields = %v, want [%s]", got, tc.want)
			}
		})
	}
}

func TestCursorRoundTrip(t *testing.T) {
	c := notes.Cursor{CreatedAt: time.Date(2026, 5, 6, 7, 8, 9, 123456000, time.UTC), ID: uuid.Must(uuid.NewV7())}
	got, err := notes.DecodeCursor(notes.EncodeCursor(c))
	if err != nil {
		t.Fatalf("DecodeCursor: %v", err)
	}
	if !got.CreatedAt.Equal(c.CreatedAt) || got.ID != c.ID {
		t.Errorf("round trip = %+v, want %+v", got, c)
	}
}
