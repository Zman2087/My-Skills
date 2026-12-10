// Package cli is the command-line transport: it parses arguments with the standard flag
// package, runs one command against a notes.Client and writes the result. Data goes to
// stdout, messages and errors to stderr, and the exit code says how it went (see ExitOK...).
package cli

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"time"

	"placeholder.invalid/module/internal/config"
	"placeholder.invalid/module/internal/notes"
)

// Exit codes.
const (
	ExitOK          = 0   // success
	ExitError       = 1   // runtime or API error
	ExitUsage       = 2   // bad command line: unknown command or flag, missing argument
	ExitNotFound    = 4   // the note does not exist
	ExitInterrupted = 130 // Ctrl-C (128 + SIGINT)
)

// ClientFactory builds the API client once the configuration is known (main wires api.New).
type ClientFactory func(cfg config.Config, userAgent string) (notes.Client, error)

// App is one invocation's environment. main fills it from the real process; tests fake it.
type App struct {
	Name    string // binary name: used in help, the User-Agent, env var names and the config path
	Version string
	Commit  string

	Stdin                          io.Reader
	Stdout, Stderr                 io.Writer
	StdinTTY, StdoutTTY, StderrTTY bool

	Getenv    func(string) string
	ConfigDir func() (string, error) // os.UserConfigDir
	NewClient ClientFactory
}

// globals are the flags every command accepts.
type globals struct {
	apiURL  string
	output  string
	quiet   bool
	noColor bool
	timeout time.Duration
	version bool
}

// register adds the global flags to fs, keeping values already parsed as the defaults.
func (g *globals) register(fs *flag.FlagSet) {
	fs.StringVar(&g.apiURL, "api-url", g.apiURL, "notes API base `URL`")
	fs.StringVar(&g.output, "output", g.output, "output `format`: table or json")
	fs.BoolVar(&g.quiet, "quiet", g.quiet, "print only essential output")
	fs.BoolVar(&g.quiet, "q", g.quiet, "short for --quiet")
	fs.BoolVar(&g.noColor, "no-color", g.noColor, "disable colour")
	fs.DurationVar(&g.timeout, "timeout", g.timeout, "request timeout")
	fs.BoolVar(&g.version, "version", g.version, "show the version")
}

func (g *globals) validate() error {
	switch g.output {
	case "", config.OutputTable, config.OutputJSON:
	default:
		return usagef("", "--output must be %q or %q, not %q", config.OutputTable, config.OutputJSON, g.output)
	}
	if g.timeout < 0 {
		return usagef("", "--timeout must be positive, not %s", g.timeout)
	}
	return nil
}

// Run executes one command line (without the program name) and returns the exit code.
func (a *App) Run(ctx context.Context, args []string) int {
	s := &session{app: a, g: &globals{}}
	err := a.dispatch(ctx, s, args)
	return a.report(ctx, s, err)
}

func (a *App) dispatch(ctx context.Context, s *session, args []string) error {
	fs := a.newFlagSet(a.Name)
	s.g.register(fs)
	if err := fs.Parse(args); err != nil {
		return a.parseError(err, nil)
	}
	if err := s.g.validate(); err != nil {
		return err
	}
	if s.g.version {
		return runVersion(ctx, s, false)
	}
	rest := fs.Args()
	if len(rest) == 0 {
		a.writeMainHelp(a.Stderr)
		return errSilentUsage
	}
	if rest[0] == "help" {
		return a.help(rest[1:])
	}
	cmd := a.lookup(rest[0])
	if cmd == nil {
		return usagef("", "unknown command %q", rest[0])
	}
	return a.runCommand(ctx, s, cmd, rest[1:])
}

func (a *App) runCommand(ctx context.Context, s *session, cmd *command, args []string) error {
	fs := a.newFlagSet(a.Name + " " + cmd.name)
	run := cmd.setup(fs)
	s.g.register(fs)
	pos, err := parseInterspersed(fs, args)
	if err != nil {
		return a.parseError(err, cmd)
	}
	if err := s.g.validate(); err != nil {
		var ue *usageError
		if errors.As(err, &ue) {
			ue.cmd = cmd.name
		}
		return err
	}
	if s.g.version {
		return runVersion(ctx, s, false)
	}
	if cmd.needsAPI {
		if err := s.connect(); err != nil {
			return err
		}
	}
	return run(ctx, s, pos)
}

// parseError turns a flag package error into help output (-h) or a usage error.
func (a *App) parseError(err error, cmd *command) error {
	if errors.Is(err, flag.ErrHelp) {
		if cmd == nil {
			a.writeMainHelp(a.Stdout)
		} else {
			a.writeCommandHelp(a.Stdout, cmd)
		}
		return nil
	}
	name := ""
	if cmd != nil {
		name = cmd.name
	}
	return &usageError{msg: err.Error(), cmd: name}
}

func (a *App) newFlagSet(name string) *flag.FlagSet {
	fs := flag.NewFlagSet(name, flag.ContinueOnError)
	fs.SetOutput(io.Discard) // errors are reported by report(), help by writeHelp
	return fs
}

// parseInterspersed parses flags that appear before, between or after positional arguments
// (`get ID --output json`). Everything after "--" is positional.
func parseInterspersed(fs *flag.FlagSet, args []string) ([]string, error) {
	var pos []string
	for {
		if err := fs.Parse(args); err != nil {
			return nil, err
		}
		rest := fs.Args()
		consumed := len(args) - len(rest)
		if consumed > 0 && args[consumed-1] == "--" {
			return append(pos, rest...), nil
		}
		if len(rest) == 0 {
			return pos, nil
		}
		pos = append(pos, rest[0])
		args = rest[1:]
	}
}

// session holds what one run needs: flags, the resolved config and the client.
type session struct {
	app    *App
	g      *globals
	cfg    config.Config
	loaded bool
	client notes.Client
}

// connect resolves the configuration and builds the API client.
func (s *session) connect() error {
	if s.loaded {
		return nil
	}
	dir := ""
	if s.app.ConfigDir != nil {
		if d, err := s.app.ConfigDir(); err == nil {
			dir = d
		}
	}
	cfg, err := config.Load(config.Input{
		App:       s.app.Name,
		Flags:     config.Flags{APIURL: s.g.apiURL, Output: s.g.output, Timeout: s.g.timeout},
		Getenv:    s.app.Getenv,
		ConfigDir: dir,
	})
	if err != nil {
		return err
	}
	client, err := s.app.NewClient(cfg, s.app.userAgent())
	if err != nil {
		return fmt.Errorf("create API client: %w", err)
	}
	s.cfg, s.client, s.loaded = cfg, client, true
	return nil
}

func (a *App) userAgent() string { return a.Name + "/" + a.version() }

func (a *App) version() string {
	if a.Version == "" {
		return "0.0.0-dev"
	}
	return a.Version
}

func (a *App) commit() string {
	if a.Commit == "" {
		return "unknown"
	}
	return a.Commit
}

func (a *App) getenv(key string) string {
	if a.Getenv == nil {
		return ""
	}
	return a.Getenv(key)
}
