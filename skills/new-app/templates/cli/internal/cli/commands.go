package cli

import (
	"bufio"
	"context"
	"flag"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"

	"placeholder.invalid/module/internal/notes"
)

// maxInputBytes bounds a body read from a file or stdin (the service limit is 10 000 characters).
const maxInputBytes = 1 << 20

// runFunc runs a command with its positional arguments. Flags are already parsed.
type runFunc func(ctx context.Context, s *session, args []string) error

// command is one subcommand. setup registers its flags on fs and returns the function that
// runs it, so flag variables live in the closure. To add a command, write one of these and
// add it to commands().
type command struct {
	name        string
	args        string // positional arguments for the usage line, e.g. "<id>"
	summary     string // one line, for the command list
	description string // a paragraph, for the command's --help
	examples    []string
	aliases     map[string]string // short flag -> long flag, for help output
	needsAPI    bool              // resolve config and build the client before run
	setup       func(fs *flag.FlagSet) runFunc
}

func (a *App) commands() []*command {
	return []*command{
		listCommand(), getCommand(), createCommand(), updateCommand(), deleteCommand(),
		versionCommand(), a.completionCommand(),
	}
}

func (a *App) lookup(name string) *command {
	for _, c := range a.commands() {
		if c.name == name {
			return c
		}
	}
	return nil
}

func listCommand() *command {
	return &command{
		name:    "list",
		summary: "List notes, newest first",
		description: "Lists one page of notes, newest first. When there are more, the next page's cursor is\n" +
			"printed on stderr (table) or in next_cursor (json). --all follows the cursors to the end.",
		examples: []string{"{app} list", "{app} list --limit 5", "{app} list --all --output json"},
		needsAPI: true,
		setup: func(fs *flag.FlagSet) runFunc {
			limit := fs.Int("limit", notes.DefaultLimit, "fetch `N` notes per page, 1-100")
			all := fs.Bool("all", false, "fetch every page")
			cursor := fs.String("cursor", "", "start at `CURSOR` from a previous page's output")
			return func(ctx context.Context, s *session, args []string) error {
				if err := noArgs("list", args); err != nil {
					return err
				}
				if *limit < 1 || *limit > notes.MaxLimit {
					return usagef("list", "--limit must be between 1 and %d, not %d", notes.MaxLimit, *limit)
				}
				if *all {
					if *cursor != "" {
						return usagef("list", "--all and --cursor cannot be used together")
					}
					size := *limit
					if !isSet(fs, "limit") {
						size = notes.MaxLimit
					}
					items, err := notes.ListAll(ctx, s.client, size)
					if err != nil {
						return err
					}
					return s.out().page(notes.Page{Items: items})
				}
				page, err := s.client.List(ctx, *limit, *cursor)
				if err != nil {
					return err
				}
				return s.out().page(page)
			}
		},
	}
}

func getCommand() *command {
	return &command{
		name:        "get",
		args:        "<id>",
		summary:     "Show one note",
		description: "Shows one note with its body.",
		examples:    []string{"{app} get 01960000-0000-7000-8000-000000000001", "{app} get <id> --output json"},
		needsAPI:    true,
		setup: func(*flag.FlagSet) runFunc {
			return func(ctx context.Context, s *session, args []string) error {
				id, err := oneID("get", args)
				if err != nil {
					return err
				}
				n, err := s.client.Get(ctx, id)
				if err != nil {
					return noteErr(id, err)
				}
				return s.out().note(n)
			}
		},
	}
}

func createCommand() *command {
	return &command{
		name:    "create",
		summary: "Create a note",
		description: "Creates a note. The body comes from --body, from a file with --body-file, or from stdin\n" +
			"with --body-file - (or --body -). With --quiet only the new note's ID is printed.",
		examples: []string{
			"{app} create --title \"Groceries\" --body \"Milk, eggs\"",
			"{app} create --title \"Meeting notes\" --body-file notes.md",
			"echo \"Remember the keys\" | {app} create --title \"Reminder\" --body-file -",
			"id=$({app} create --title \"Draft\" --quiet)",
		},
		needsAPI: true,
		setup: func(fs *flag.FlagSet) runFunc {
			title := fs.String("title", "", "set the title to `TITLE` (required, up to 200 characters)")
			body := fs.String("body", "", "set the body to `TEXT` (\"-\" reads stdin)")
			bodyFile := fs.String("body-file", "", "read the body from `FILE` (\"-\" reads stdin)")
			return func(ctx context.Context, s *session, args []string) error {
				if err := noArgs("create", args); err != nil {
					return err
				}
				if !isSet(fs, "title") {
					return usagef("create", "--title is required")
				}
				text, _, err := s.readBody(fs, *body, *bodyFile, "create")
				if err != nil {
					return err
				}
				d := notes.Draft{Title: *title, Body: text}
				if err = d.Validate(); err != nil {
					return err
				}
				n, err := s.client.Create(ctx, d)
				if err != nil {
					return err
				}
				return s.out().changed(n, "Created")
			}
		},
	}
}

func updateCommand() *command {
	return &command{
		name:        "update",
		args:        "<id>",
		summary:     "Change a note's title or body",
		description: "Changes the title, the body or both. Fields you leave out stay as they are; --body \"\" clears the body.",
		examples: []string{
			"{app} update <id> --title \"New title\"",
			"{app} update <id> --body-file notes.md",
		},
		needsAPI: true,
		setup: func(fs *flag.FlagSet) runFunc {
			title := fs.String("title", "", "change the title to `TITLE`")
			body := fs.String("body", "", "change the body to `TEXT` (\"-\" reads stdin)")
			bodyFile := fs.String("body-file", "", "read the new body from `FILE` (\"-\" reads stdin)")
			return func(ctx context.Context, s *session, args []string) error {
				id, err := oneID("update", args)
				if err != nil {
					return err
				}
				var p notes.Patch
				if isSet(fs, "title") {
					p.Title = title
				}
				text, given, err := s.readBody(fs, *body, *bodyFile, "update")
				if err != nil {
					return err
				}
				if given {
					p.Body = &text
				}
				if p.Title == nil && p.Body == nil {
					return usagef("update", "nothing to update: give --title, --body or --body-file")
				}
				if err = p.Validate(); err != nil {
					return err
				}
				n, err := s.client.Update(ctx, id, p)
				if err != nil {
					return noteErr(id, err)
				}
				return s.out().changed(n, "Updated")
			}
		},
	}
}

func deleteCommand() *command {
	return &command{
		name:    "delete",
		args:    "<id>",
		summary: "Delete a note",
		description: "Deletes a note. On a terminal it asks first; in scripts and pipes it refuses unless\n" +
			"you pass --yes.",
		examples: []string{"{app} delete <id>", "{app} delete <id> --yes"},
		aliases:  map[string]string{"y": "yes"},
		needsAPI: true,
		setup: func(fs *flag.FlagSet) runFunc {
			yes := fs.Bool("yes", false, "delete without asking")
			fs.BoolVar(yes, "y", false, "short for --yes")
			return func(ctx context.Context, s *session, args []string) error {
				id, err := oneID("delete", args)
				if err != nil {
					return err
				}
				if !*yes {
					ok, err := s.confirm(fmt.Sprintf("Delete note %s? This cannot be undone. [y/N] ", id))
					if err != nil {
						return err
					}
					if !ok {
						s.info("Not deleted.")
						return nil
					}
				}
				if err := s.client.Delete(ctx, id); err != nil {
					return noteErr(id, err)
				}
				return s.out().deleted(id)
			}
		},
	}
}

func versionCommand() *command {
	return &command{
		name:        "version",
		summary:     "Show the version",
		description: "Shows this program's version and commit. --server also asks the service for its version.",
		examples:    []string{"{app} version", "{app} version --server --output json"},
		setup: func(fs *flag.FlagSet) runFunc {
			server := fs.Bool("server", false, "also show the service's version (GET /version)")
			return func(ctx context.Context, s *session, args []string) error {
				if err := noArgs("version", args); err != nil {
					return err
				}
				return runVersion(ctx, s, *server)
			}
		},
	}
}

func runVersion(ctx context.Context, s *session, server bool) error {
	v := versionInfo{Version: s.app.version(), Commit: s.app.commit()}
	if server {
		if err := s.connect(); err != nil {
			return err
		}
		sv, err := s.client.Version(ctx)
		if err != nil {
			return err
		}
		v.Server = &serverVersion{Version: sv.Version, Commit: sv.Commit, URL: s.cfg.APIURL}
	}
	return s.out().version(s.app.Name, v)
}

// readBody returns the body from --body or --body-file, and whether either was given.
func (s *session) readBody(fs *flag.FlagSet, body, file, cmd string) (string, bool, error) {
	bodySet, fileSet := isSet(fs, "body"), isSet(fs, "body-file")
	switch {
	case bodySet && fileSet:
		return "", false, usagef(cmd, "use --body or --body-file, not both")
	case bodySet && body == "-", fileSet && file == "-":
		if s.app.StdinTTY {
			s.info("Reading the body from stdin; finish with Ctrl-D.")
		}
		text, err := readLimited(s.app.Stdin, "stdin")
		return text, true, err
	case fileSet:
		f, err := os.Open(filepath.Clean(file))
		if err != nil {
			return "", false, usagef(cmd, "cannot read --body-file: %v", err)
		}
		defer func() { _ = f.Close() }()
		text, err := readLimited(f, file)
		return text, true, err
	}
	return body, bodySet, nil
}

func readLimited(r io.Reader, name string) (string, error) {
	if r == nil {
		return "", nil
	}
	b, err := io.ReadAll(io.LimitReader(r, maxInputBytes+1))
	if err != nil {
		return "", fmt.Errorf("read %s: %w", name, err)
	}
	if len(b) > maxInputBytes {
		return "", fmt.Errorf("%s is larger than %d bytes", name, maxInputBytes)
	}
	return string(b), nil
}

// confirm asks a yes/no question on stderr and reads the answer from stdin. Without a
// terminal it refuses, because nobody can answer.
func (s *session) confirm(question string) (bool, error) {
	if !s.app.StdinTTY {
		return false, usagef("delete", "refusing to delete without confirmation: stdin is not a terminal; pass --yes to delete without asking")
	}
	_, _ = fmt.Fprint(s.app.Stderr, question)
	line, err := bufio.NewReader(s.app.Stdin).ReadString('\n')
	if err != nil && line == "" {
		_, _ = fmt.Fprintln(s.app.Stderr)
		return false, nil
	}
	switch strings.ToLower(strings.TrimSpace(line)) {
	case "y", "yes":
		return true, nil
	}
	return false, nil
}

// info writes a message for people to stderr, unless --quiet.
func (s *session) info(msg string) {
	if !s.g.quiet {
		_, _ = fmt.Fprintln(s.app.Stderr, msg)
	}
}

func noArgs(cmd string, args []string) error {
	if len(args) > 0 {
		return usagef(cmd, "unexpected argument %q", args[0])
	}
	return nil
}

func oneID(cmd string, args []string) (string, error) {
	switch {
	case len(args) == 0:
		return "", usagef(cmd, "missing note ID")
	case len(args) > 1:
		return "", usagef(cmd, "expected one note ID, got %d arguments", len(args))
	case !notes.ValidID(args[0]):
		return "", usagef(cmd, "%q is not a note ID (IDs are letters, digits and hyphens)", sanitizeLine(args[0]))
	}
	return args[0], nil
}

// isSet reports whether the flag was given on the command line (even with its default value).
func isSet(fs *flag.FlagSet, name string) bool {
	set := false
	fs.Visit(func(f *flag.Flag) {
		if f.Name == name {
			set = true
		}
	})
	return set
}
