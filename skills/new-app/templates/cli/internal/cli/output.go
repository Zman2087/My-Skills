package cli

import (
	"encoding/json"
	"fmt"
	"io"
	"strings"
	"text/tabwriter"
	"time"
	"unicode/utf8"

	"placeholder.invalid/module/internal/config"
	"placeholder.invalid/module/internal/notes"
)

const (
	ansiBold  = "\x1b[1m"
	ansiRed   = "\x1b[31m"
	ansiReset = "\x1b[0m"

	timeLayout  = "2006-01-02 15:04 UTC"
	maxTitleCol = 48
)

// versionInfo is the JSON shape of `version`.
type versionInfo struct {
	Version string         `json:"version"`
	Commit  string         `json:"commit"`
	Server  *serverVersion `json:"server,omitempty"`
}

type serverVersion struct {
	Version string `json:"version"`
	Commit  string `json:"commit"`
	URL     string `json:"url"`
}

// printer writes command results in the chosen format. JSON is one document per run, with
// the same field names as the API, so scripts can rely on it.
type printer struct {
	s      *session
	w      io.Writer
	format string
	color  bool
}

func (s *session) out() *printer {
	format := s.g.output
	if format == "" && s.loaded {
		format = s.cfg.Output
	}
	if format == "" {
		format = config.OutputJSON
		if s.app.StdoutTTY {
			format = config.OutputTable
		}
	}
	return &printer{s: s, w: s.app.Stdout, format: format, color: s.app.stdoutColor(s.g.noColor)}
}

func (p *printer) json(v any) error {
	enc := json.NewEncoder(p.w)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	return enc.Encode(v)
}

func (p *printer) page(pg notes.Page) error {
	if pg.Items == nil {
		pg.Items = []notes.Note{}
	}
	if p.format == config.OutputJSON {
		return p.json(pg)
	}
	if len(pg.Items) == 0 && pg.NextCursor == nil {
		p.s.info(fmt.Sprintf("No notes yet. Create one with: %s create --title \"My first note\"", p.s.app.Name))
		return nil
	}
	tw := tabwriter.NewWriter(p.w, 0, 0, 2, ' ', 0)
	p.header(tw, "ID\tTITLE\tUPDATED")
	for _, n := range pg.Items {
		_, _ = fmt.Fprintf(tw, "%s\t%s\t%s\n", sanitizeLine(n.ID), truncate(sanitizeLine(n.Title), maxTitleCol), formatTime(n.UpdatedAt))
	}
	if err := tw.Flush(); err != nil {
		return err
	}
	if pg.NextCursor != nil {
		p.s.info(fmt.Sprintf("More notes: add --cursor %s for the next page, or --all for every page.", sanitizeLine(*pg.NextCursor)))
	}
	return nil
}

func (p *printer) header(w io.Writer, cols string) {
	if p.color {
		_, _ = fmt.Fprintf(w, "%s%s%s\n", ansiBold, cols, ansiReset)
		return
	}
	_, _ = fmt.Fprintln(w, cols)
}

func (p *printer) note(n notes.Note) error {
	if p.format == config.OutputJSON {
		return p.json(n)
	}
	tw := tabwriter.NewWriter(p.w, 0, 0, 2, ' ', 0)
	_, _ = fmt.Fprintf(tw, "ID\t%s\n", sanitizeLine(n.ID))
	_, _ = fmt.Fprintf(tw, "Title\t%s\n", sanitizeLine(n.Title))
	_, _ = fmt.Fprintf(tw, "Created\t%s\n", formatTime(n.CreatedAt))
	_, _ = fmt.Fprintf(tw, "Updated\t%s\n", formatTime(n.UpdatedAt))
	if err := tw.Flush(); err != nil {
		return err
	}
	if n.Body != "" {
		_, _ = fmt.Fprintf(p.w, "\n%s\n", strings.TrimRight(sanitizeText(n.Body), "\n"))
	}
	return nil
}

// changed prints a created or updated note: the note itself, or only its ID with --quiet.
func (p *printer) changed(n notes.Note, verb string) error {
	if p.format == config.OutputJSON {
		return p.json(n)
	}
	if p.s.g.quiet {
		_, err := fmt.Fprintln(p.w, sanitizeLine(n.ID))
		return err
	}
	p.s.info(fmt.Sprintf("%s note %s.", verb, sanitizeLine(n.ID)))
	return p.note(n)
}

func (p *printer) deleted(id string) error {
	if p.format == config.OutputJSON {
		return p.json(struct {
			ID      string `json:"id"`
			Deleted bool   `json:"deleted"`
		}{id, true})
	}
	p.s.info(fmt.Sprintf("Deleted note %s.", id))
	return nil
}

func (p *printer) version(name string, v versionInfo) error {
	if p.format == config.OutputJSON {
		return p.json(v)
	}
	_, _ = fmt.Fprintf(p.w, "%s %s (commit %s)\n", name, v.Version, v.Commit)
	if v.Server != nil {
		_, _ = fmt.Fprintf(p.w, "server %s (commit %s) at %s\n",
			sanitizeLine(v.Server.Version), sanitizeLine(v.Server.Commit), v.Server.URL)
	}
	return nil
}

func formatTime(t time.Time) string {
	if t.IsZero() {
		return "-"
	}
	return t.UTC().Format(timeLayout)
}

func truncate(s string, n int) string {
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	r := []rune(s)
	return string(r[:n-3]) + "..."
}

// stdoutColor decides colour for stdout: a terminal, no --no-color, NO_COLOR unset, TERM not dumb.
func (a *App) stdoutColor(noColor bool) bool {
	return a.StdoutTTY && a.colorAllowed(noColor)
}

func (a *App) stderrColor(noColor bool) bool { return a.StderrTTY && a.colorAllowed(noColor) }

func (a *App) colorAllowed(noColor bool) bool {
	return !noColor && a.getenv("NO_COLOR") == "" && a.getenv("TERM") != "dumb"
}
