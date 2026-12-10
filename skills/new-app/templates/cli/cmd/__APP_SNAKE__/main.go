// Command {{APP_NAME}} is a command-line client for the notes service API.
//
//	{{APP_NAME}} list | get <id> | create --title T | update <id> | delete <id> | version | completion <shell>
//
// main only wires the real process (stdin/stdout/stderr, environment, config directory,
// signals) to the cli package; run --help for usage.
package main

import (
	"context"
	"io"
	"os"
	"os/signal"
	"syscall"

	"placeholder.invalid/module/internal/api"
	"placeholder.invalid/module/internal/cli"
	"placeholder.invalid/module/internal/config"
	"placeholder.invalid/module/internal/notes"
)

// Set at build time: -ldflags "-X main.version=1.2.3 -X main.commit=abc123".
var (
	version = ""
	commit  = ""
)

// appName is the binary name; it also names the env vars ({{APP_NAME}} -> <APP>_API_URL) and
// the config directory.
const appName = "{{APP_NAME}}"

func main() {
	// The first Ctrl-C cancels ctx (in-flight requests stop, exit code 130); a second one
	// kills the process, because stop() restores the default handler.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	go func() {
		<-ctx.Done()
		stop()
	}()
	code := run(ctx, os.Args[1:], os.Stdin, os.Stdout, os.Stderr)
	stop()
	os.Exit(code)
}

// run builds the dependencies from the real process and runs one command line.
func run(ctx context.Context, args []string, stdin io.Reader, stdout, stderr io.Writer) int {
	app := &cli.App{
		Name:      appName,
		Version:   version,
		Commit:    commit,
		Stdin:     stdin,
		Stdout:    stdout,
		Stderr:    stderr,
		StdinTTY:  isTerminal(stdin),
		StdoutTTY: isTerminal(stdout),
		StderrTTY: isTerminal(stderr),
		Getenv:    os.Getenv,
		ConfigDir: os.UserConfigDir,
		NewClient: newClient,
	}
	return app.Run(ctx, args)
}

func newClient(cfg config.Config, userAgent string) (notes.Client, error) {
	c, err := api.New(api.Options{BaseURL: cfg.APIURL, Token: cfg.Token, Timeout: cfg.Timeout, UserAgent: userAgent})
	if err != nil {
		return nil, err
	}
	return c, nil
}

// isTerminal reports whether v is a terminal, using only the standard library: a character
// device that is not the null device (`< /dev/null` is a character device too). Other
// character devices are rare as stdin/stdout; use golang.org/x/term if you need exactness.
func isTerminal(v any) bool {
	f, ok := v.(*os.File)
	if !ok {
		return false
	}
	info, err := f.Stat()
	if err != nil || info.Mode()&os.ModeCharDevice == 0 {
		return false
	}
	null, err := os.Stat(os.DevNull)
	return err != nil || !os.SameFile(info, null)
}
