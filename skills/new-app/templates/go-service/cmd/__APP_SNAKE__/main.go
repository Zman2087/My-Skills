// Command {{APP_NAME}} runs the notes HTTP service, or applies database migrations:
//
//	{{APP_NAME}}                       serve HTTP on $PORT
//	{{APP_NAME}} migrate [up|down|status]
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"placeholder.invalid/module/internal/config"
	httpapi "placeholder.invalid/module/internal/http"
	"placeholder.invalid/module/internal/logging"
	"placeholder.invalid/module/internal/notes"
	"placeholder.invalid/module/internal/postgres"
	"placeholder.invalid/module/migrations"
)

// Set at build time: -ldflags "-X main.version=1.2.3 -X main.commit=abc123".
var (
	version = ""
	commit  = ""
)

// shutdownTimeout is how long in-flight requests get to finish after SIGTERM/SIGINT.
const shutdownTimeout = 10 * time.Second

func main() {
	if err := run(os.Args[1:]); err != nil {
		// The logger may not exist yet (bad config), so write a plain line to stderr.
		_, _ = fmt.Fprintf(os.Stderr, "{{APP_NAME}}: %v\n", err)
		os.Exit(1)
	}
}

func run(args []string) error {
	cfg, err := config.FromEnv(config.BuildInfo{Version: version, Commit: commit})
	if err != nil {
		return err
	}
	log := logging.New(os.Stdout, cfg.LogLevel).With("app", "{{APP_NAME}}", "env", cfg.AppEnv)

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	if len(args) > 0 {
		switch args[0] {
		case "migrate":
			command := "up"
			if len(args) > 1 {
				command = args[1]
			}
			return postgres.Migrate(ctx, cfg.DatabaseURL, migrations.FS, command, os.Stdout)
		default:
			return fmt.Errorf("unknown command %q (usage: {{APP_NAME}} [migrate [up|down|status]])", args[0])
		}
	}
	return serve(ctx, cfg, log)
}

func serve(ctx context.Context, cfg config.Config, log *slog.Logger) error {
	pool, err := postgres.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	handler := httpapi.NewHandler(httpapi.Deps{
		Notes:   notes.NewService(postgres.NewNotesRepository(pool)),
		DB:      pool,
		Logger:  log,
		Version: cfg.Version,
		Commit:  cfg.Commit,
	})
	srv := httpapi.NewServer(net.JoinHostPort("", strconv.Itoa(cfg.Port)), handler, log)

	errCh := make(chan error, 1)
	go func() {
		log.Info("listening", "port", cfg.Port, "version", cfg.Version, "commit", cfg.Commit)
		errCh <- srv.ListenAndServe()
	}()

	select {
	case err := <-errCh:
		if !errors.Is(err, http.ErrServerClosed) {
			return fmt.Errorf("http server: %w", err)
		}
		return nil
	case <-ctx.Done():
	}

	log.Info("shutting down", "drain_timeout", shutdownTimeout.String())
	shutdownCtx, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		return fmt.Errorf("graceful shutdown: %w", err)
	}
	log.Info("stopped")
	return nil
}
