package postgres

import (
	"context"
	"database/sql"
	"fmt"
	"io"
	"io/fs"
	"path"
	"strings"
	"testing/fstest"

	"github.com/jackc/pgx/v5/stdlib"
	"github.com/pressly/goose/v3"
)

// Migrate runs a goose command ("up", "down" or "status") against databaseURL.
//
// Migrations live in migrations/ as NNNN_name.up.sql / NNNN_name.down.sql pairs (the repo-wide
// convention). goose expects one file per version with "-- +goose Up/Down" sections, so the pairs are
// joined in memory before goose sees them. goose annotations such as StatementBegin/End or
// NO TRANSACTION may still be used inside the .up.sql/.down.sql files.
func Migrate(ctx context.Context, databaseURL string, migrations fs.FS, command string, out io.Writer) error {
	gooseFS, err := gooseMigrations(migrations)
	if err != nil {
		return err
	}
	pool, err := Open(ctx, databaseURL)
	if err != nil {
		return err
	}
	db := stdlib.OpenDBFromPool(pool)
	defer func() {
		_ = db.Close() // closes the *sql.DB wrapper only
		pool.Close()
	}()
	return runGoose(ctx, db, gooseFS, command, out)
}

func runGoose(ctx context.Context, db *sql.DB, fsys fs.FS, command string, out io.Writer) error {
	provider, err := goose.NewProvider(goose.DialectPostgres, db, fsys)
	if err != nil {
		return fmt.Errorf("init migrations: %w", err)
	}
	switch command {
	case "up":
		results, err := provider.Up(ctx)
		printResults(out, results)
		if err != nil {
			return fmt.Errorf("migrate up: %w", err)
		}
		if len(results) == 0 {
			_, _ = fmt.Fprintln(out, "no pending migrations")
		}
	case "down":
		result, err := provider.Down(ctx)
		if result != nil {
			printResults(out, []*goose.MigrationResult{result})
		}
		if err != nil {
			return fmt.Errorf("migrate down: %w", err)
		}
	case "status":
		statuses, err := provider.Status(ctx)
		if err != nil {
			return fmt.Errorf("migrate status: %w", err)
		}
		for _, s := range statuses {
			_, _ = fmt.Fprintf(out, "%-8s %s\n", s.State, s.Source.Path)
		}
	default:
		return fmt.Errorf("unknown migrate command %q (want up, down or status)", command)
	}
	return nil
}

func printResults(out io.Writer, results []*goose.MigrationResult) {
	for _, r := range results {
		_, _ = fmt.Fprintf(out, "%-4s %s (%s)\n", r.Direction, r.Source.Path, r.Duration.Round(1e6))
	}
}

// gooseMigrations converts NNNN_name.up.sql / .down.sql pairs into goose's single-file format.
func gooseMigrations(src fs.FS) (fs.FS, error) {
	ups, err := fs.Glob(src, "*.up.sql")
	if err != nil {
		return nil, fmt.Errorf("list migrations: %w", err)
	}
	if len(ups) == 0 {
		return nil, fmt.Errorf("no *.up.sql migrations found")
	}
	out := fstest.MapFS{}
	for _, up := range ups {
		base := strings.TrimSuffix(path.Base(up), ".up.sql")
		upSQL, err := fs.ReadFile(src, up)
		if err != nil {
			return nil, fmt.Errorf("read %s: %w", up, err)
		}
		downSQL, err := fs.ReadFile(src, base+".down.sql")
		if err != nil {
			return nil, fmt.Errorf("migration %s has no matching .down.sql: %w", base, err)
		}
		combined := "-- +goose Up\n" + string(upSQL) + "\n-- +goose Down\n" + string(downSQL) + "\n"
		out[base+".sql"] = &fstest.MapFile{Data: []byte(combined), Mode: 0o444}
	}
	return out, nil
}
