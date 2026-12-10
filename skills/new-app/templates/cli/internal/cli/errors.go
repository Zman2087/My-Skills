package cli

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"placeholder.invalid/module/internal/config"
	"placeholder.invalid/module/internal/notes"
)

// usageError is a problem with the command line itself (exit 2).
type usageError struct {
	msg string
	cmd string // command name for the "--help" hint; "" for the top level
}

func (e *usageError) Error() string { return e.msg }

func usagef(cmd, format string, args ...any) error {
	return &usageError{msg: fmt.Sprintf(format, args...), cmd: cmd}
}

// errSilentUsage exits 2 without a message (the help text was already printed).
var errSilentUsage = errors.New("usage")

// notFoundError names the note that does not exist (exit 4).
type notFoundError struct {
	id  string
	err error
}

func (e *notFoundError) Error() string { return fmt.Sprintf("note %q not found", e.id) }
func (e *notFoundError) Unwrap() error { return e.err }

// noteErr gives a missing note a clear message; other errors pass through.
func noteErr(id string, err error) error {
	if errors.Is(err, notes.ErrNotFound) {
		return &notFoundError{id: id, err: err}
	}
	return err
}

// report writes err (if any) to stderr as "<app>: <what went wrong>" plus a line saying
// what to do about it, and returns the exit code.
func (a *App) report(ctx context.Context, s *session, err error) int {
	if err == nil {
		return ExitOK
	}
	code, hint := a.classify(ctx, s, err)
	if errors.Is(err, errSilentUsage) {
		return code
	}
	msg := err.Error()
	if code == ExitInterrupted {
		msg = "interrupted"
	}
	prefix := a.Name + ":"
	if a.stderrColor(s != nil && s.g.noColor) {
		prefix = ansiRed + prefix + ansiReset
	}
	_, _ = fmt.Fprintf(a.Stderr, "%s %s\n", prefix, sanitizeLine(msg))
	if hint != "" {
		_, _ = fmt.Fprintln(a.Stderr, hint)
	}
	return code
}

// classify maps an error to an exit code and a hint.
func (a *App) classify(ctx context.Context, s *session, err error) (int, string) {
	var (
		ue  *usageError
		ce  *config.Error
		ve  *notes.ValidationError
		nfe *notFoundError
	)
	switch {
	case ctx.Err() != nil || errors.Is(err, context.Canceled):
		return ExitInterrupted, ""
	case errors.Is(err, errSilentUsage):
		return ExitUsage, ""
	case errors.As(err, &ue):
		return ExitUsage, a.helpHint(ue.cmd)
	case errors.As(err, &ve):
		return ExitUsage, ""
	case errors.As(err, &ce):
		if ce.Source == config.SourceFlag {
			return ExitUsage, ""
		}
		return ExitError, ""
	case errors.As(err, &nfe):
		return ExitNotFound, fmt.Sprintf("Run '%s list' to see the IDs of existing notes.", a.Name)
	case errors.Is(err, notes.ErrNotFound):
		return ExitNotFound, ""
	case errors.Is(err, notes.ErrUnauthorized):
		return ExitError, fmt.Sprintf("Check the token in %s or the config file.", config.EnvToken(a.Name))
	case errors.Is(err, notes.ErrTimeout):
		return ExitError, "Try again, or allow more time with --timeout."
	case errors.Is(err, notes.ErrUnreachable):
		from := ""
		if s != nil && s.loaded {
			from = fmt.Sprintf(" (it is %s, from %s)", s.cfg.APIURL, s.cfg.APIURLFrom)
		}
		return ExitError, "Check that the service is running and the API URL is right" + from + "."
	case errors.Is(err, notes.ErrServer):
		return ExitError, "The service failed; try again later, and quote the request id if you report it."
	}
	return ExitError, ""
}

func (a *App) helpHint(cmd string) string {
	if cmd == "" {
		return fmt.Sprintf("Run '%s --help' for usage.", a.Name)
	}
	return fmt.Sprintf("Run '%s %s --help' for usage.", a.Name, cmd)
}

// sanitizeLine removes control characters (terminal escape sequences from a hostile or
// broken server) and folds newlines, so a message is one safe line.
func sanitizeLine(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r == '\n' || r == '\r' || r == '\t':
			return ' '
		case r < 0x20 || r == 0x7f || (r >= 0x80 && r < 0xa0):
			return -1
		}
		return r
	}, s)
}

// sanitizeText is sanitizeLine for multi-line text: newlines and tabs are kept.
func sanitizeText(s string) string {
	return strings.Map(func(r rune) rune {
		switch {
		case r == '\n' || r == '\t':
			return r
		case r < 0x20 || r == 0x7f || (r >= 0x80 && r < 0xa0):
			return -1
		}
		return r
	}, s)
}
