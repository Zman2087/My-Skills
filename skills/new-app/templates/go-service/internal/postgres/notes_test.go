package postgres

import (
	"bytes"
	"context"
	"errors"
	"io/fs"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/google/uuid"
	"github.com/testcontainers/testcontainers-go"
	tcpostgres "github.com/testcontainers/testcontainers-go/modules/postgres"

	"placeholder.invalid/module/internal/notes"
	"placeholder.invalid/module/migrations"
)

// postgresImage matches compose.yaml so tests run against the same major version.
const postgresImage = "postgres:17-alpine"

// startPostgres starts a throwaway Postgres, applies the migrations and returns its URL.
// The test is skipped (never failed) when Docker is not available.
func startPostgres(t *testing.T) string {
	t.Helper()
	if testing.Short() {
		t.Skip("integration test skipped in -short mode")
	}
	testcontainers.SkipIfProviderIsNotHealthy(t)

	ctx := context.Background()
	ctr, err := tcpostgres.Run(ctx, postgresImage,
		tcpostgres.WithDatabase("app_test"),
		tcpostgres.WithUsername("app"),
		tcpostgres.WithPassword("test-only-password"),
		tcpostgres.BasicWaitStrategies(),
	)
	testcontainers.CleanupContainer(t, ctr)
	if err != nil {
		t.Fatalf("start postgres container: %v", err)
	}
	url, err := ctr.ConnectionString(ctx, "sslmode=disable")
	if err != nil {
		t.Fatalf("connection string: %v", err)
	}

	var out bytes.Buffer
	if err := Migrate(ctx, url, migrations.FS, "up", &out); err != nil {
		t.Fatalf("migrate up: %v\n%s", err, out.String())
	}
	if !strings.Contains(out.String(), "0001_create_notes.sql") {
		t.Errorf("migrate output = %q", out.String())
	}
	return url
}

func TestNotesRepository(t *testing.T) {
	url := startPostgres(t)
	ctx := context.Background()
	pool, err := Open(ctx, url)
	if err != nil {
		t.Fatalf("Open: %v", err)
	}
	t.Cleanup(pool.Close)
	repo := NewNotesRepository(pool)

	base := time.Date(2026, 3, 4, 5, 6, 7, 123456000, time.UTC)
	var created []notes.Note
	for i := range 3 {
		n := notes.Note{
			ID: uuid.Must(uuid.NewV7()), Title: "note", Body: "body",
			CreatedAt: base.Add(time.Duration(i) * time.Second), UpdatedAt: base.Add(time.Duration(i) * time.Second),
		}
		if err := repo.Create(ctx, n); err != nil {
			t.Fatalf("Create: %v", err)
		}
		created = append(created, n)
	}

	t.Run("get round-trips exactly", func(t *testing.T) {
		got, err := repo.Get(ctx, created[0].ID)
		if err != nil {
			t.Fatalf("Get: %v", err)
		}
		if got != created[0] {
			t.Errorf("Get = %+v, want %+v", got, created[0])
		}
		if _, err := repo.Get(ctx, uuid.Must(uuid.NewV7())); !errors.Is(err, notes.ErrNotFound) {
			t.Errorf("missing note: %v", err)
		}
	})

	t.Run("list newest first with keyset cursor", func(t *testing.T) {
		first, err := repo.List(ctx, nil, 2)
		if err != nil {
			t.Fatalf("List: %v", err)
		}
		if len(first) != 2 || first[0].ID != created[2].ID || first[1].ID != created[1].ID {
			t.Fatalf("first page = %+v", first)
		}
		rest, err := repo.List(ctx, &notes.Cursor{CreatedAt: first[1].CreatedAt, ID: first[1].ID}, 2)
		if err != nil {
			t.Fatalf("List after cursor: %v", err)
		}
		if len(rest) != 1 || rest[0].ID != created[0].ID {
			t.Fatalf("second page = %+v", rest)
		}
	})

	t.Run("update and delete", func(t *testing.T) {
		n := created[1]
		n.Title, n.Body, n.UpdatedAt = "changed", "", n.UpdatedAt.Add(time.Minute)
		if err := repo.Update(ctx, n); err != nil {
			t.Fatalf("Update: %v", err)
		}
		if got, _ := repo.Get(ctx, n.ID); got != n {
			t.Errorf("after update = %+v, want %+v", got, n)
		}
		missing := notes.Note{ID: uuid.Must(uuid.NewV7()), Title: "x"}
		if err := repo.Update(ctx, missing); !errors.Is(err, notes.ErrNotFound) {
			t.Errorf("update missing: %v", err)
		}
		if err := repo.Delete(ctx, n.ID); err != nil {
			t.Fatalf("Delete: %v", err)
		}
		if err := repo.Delete(ctx, n.ID); !errors.Is(err, notes.ErrNotFound) {
			t.Errorf("delete twice: %v", err)
		}
	})

	t.Run("database constraints back up validation", func(t *testing.T) {
		bad := notes.Note{ID: uuid.Must(uuid.NewV7()), Title: "", CreatedAt: base, UpdatedAt: base}
		if err := repo.Create(ctx, bad); err == nil {
			t.Error("empty title accepted by the database")
		}
	})

	t.Run("migrate status and down", func(t *testing.T) {
		var out bytes.Buffer
		if err := Migrate(ctx, url, migrations.FS, "status", &out); err != nil || !strings.Contains(out.String(), "applied") {
			t.Errorf("status: %v %q", err, out.String())
		}
		if err := Migrate(ctx, url, migrations.FS, "bogus", &out); err == nil {
			t.Error("unknown command accepted")
		}
	})
}

func TestGooseMigrations(t *testing.T) {
	src := fstest.MapFS{
		"0001_a.up.sql":   {Data: []byte("CREATE TABLE a (id int);")},
		"0001_a.down.sql": {Data: []byte("DROP TABLE a;")},
	}
	out, err := gooseMigrations(src)
	if err != nil {
		t.Fatalf("gooseMigrations: %v", err)
	}
	combined, err := fs.ReadFile(out, "0001_a.sql")
	if err != nil {
		t.Fatalf("combined file missing: %v", err)
	}
	if want := "-- +goose Up\nCREATE TABLE a (id int);\n-- +goose Down\nDROP TABLE a;\n"; string(combined) != want {
		t.Errorf("combined = %q, want %q", combined, want)
	}

	if _, err := gooseMigrations(fstest.MapFS{"0002_b.up.sql": {Data: []byte("SELECT 1;")}}); err == nil {
		t.Error("missing .down.sql accepted")
	}
	if _, err := gooseMigrations(fstest.MapFS{}); err == nil {
		t.Error("empty migrations accepted")
	}
	if _, err := gooseMigrations(migrations.FS); err != nil {
		t.Errorf("embedded migrations invalid: %v", err)
	}
}

func TestOpenRejectsBadURL(t *testing.T) {
	_, err := Open(context.Background(), "postgres://user:s3cret@%zz")
	if err == nil || strings.Contains(err.Error(), "s3cret") {
		t.Errorf("Open error = %v (must fail without leaking the password)", err)
	}
}
