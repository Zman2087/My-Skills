package cli_test

import (
	"context"
	"encoding/json"
	"flag"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"placeholder.invalid/module/internal/api"
	"placeholder.invalid/module/internal/api/apitest"
	"placeholder.invalid/module/internal/cli"
	"placeholder.invalid/module/internal/config"
	"placeholder.invalid/module/internal/notes"
)

var update = flag.Bool("update", false, "rewrite the golden files in testdata/")

// testApp is a fixed name so golden files do not depend on what the project is called.
const testApp = "demo-cli"

// env is one fake process environment for a run.
type env struct {
	vars      map[string]string
	configDir string
	stdin     string
	stdinTTY  bool
	stdoutTTY bool
	stderrTTY bool
}

type result struct {
	code           int
	stdout, stderr string
}

// run executes the CLI end to end (flags -> config -> real HTTP client -> fake server).
func run(ctx context.Context, t *testing.T, e env, args ...string) result {
	t.Helper()
	var stdout, stderr strings.Builder
	app := &cli.App{
		Name: testApp, Version: "1.2.3", Commit: "abc1234",
		Stdin: strings.NewReader(e.stdin), Stdout: &stdout, Stderr: &stderr,
		StdinTTY: e.stdinTTY, StdoutTTY: e.stdoutTTY, StderrTTY: e.stderrTTY,
		Getenv:    func(k string) string { return e.vars[k] },
		ConfigDir: func() (string, error) { return e.configDir, nil },
		NewClient: func(cfg config.Config, ua string) (notes.Client, error) {
			return api.New(api.Options{BaseURL: cfg.APIURL, Token: cfg.Token, Timeout: cfg.Timeout, UserAgent: ua})
		},
	}
	code := app.Run(ctx, args)
	return result{code: code, stdout: stdout.String(), stderr: stderr.String()}
}

// newEnv points the CLI at srv through the environment, with an empty config directory.
func newEnv(t *testing.T, srv *apitest.Server) env {
	t.Helper()
	return env{vars: map[string]string{config.EnvAPIURL(testApp): srv.URL}, configDir: t.TempDir()}
}

func golden(t *testing.T, name, got string) {
	t.Helper()
	path := filepath.Join("testdata", name+".golden")
	if *update {
		if err := os.WriteFile(path, []byte(got), 0o600); err != nil {
			t.Fatal(err)
		}
		return
	}
	want, err := os.ReadFile(filepath.Clean(path))
	if err != nil {
		t.Fatalf("%v (run: go test ./internal/cli -update)", err)
	}
	if got != string(want) {
		t.Errorf("%s differs from the golden file (run go test ./internal/cli -update if the change is intended)\n--- got\n%s\n--- want\n%s", path, got, want)
	}
}

func wantCode(t *testing.T, r result, code int) {
	t.Helper()
	if r.code != code {
		t.Fatalf("exit code = %d, want %d\nstdout: %s\nstderr: %s", r.code, code, r.stdout, r.stderr)
	}
}

func TestListTableGolden(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Seed(3)
	e := newEnv(t, srv)

	r := run(t.Context(), t, e, "list", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	golden(t, "list_table", r.stdout)

	// On a terminal, table is the default (NO_COLOR keeps it free of escape codes).
	e.stdoutTTY = true
	e.vars["NO_COLOR"] = "1"
	r = run(t.Context(), t, e, "list")
	wantCode(t, r, cli.ExitOK)
	golden(t, "list_table", r.stdout)
}

func TestListJSONWhenPiped(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Seed(2)

	r := run(t.Context(), t, newEnv(t, srv), "list")
	wantCode(t, r, cli.ExitOK)
	var page notes.Page
	if err := json.Unmarshal([]byte(r.stdout), &page); err != nil {
		t.Fatalf("stdout is not one JSON document: %v\n%s", err, r.stdout)
	}
	if len(page.Items) != 2 || page.Items[0].Title != "Note 2" || page.NextCursor != nil {
		t.Errorf("page = %+v, want 2 notes newest first and no next cursor", page)
	}
	if r.stderr != "" {
		t.Errorf("stderr = %q, want nothing", r.stderr)
	}
}

func TestListEmpty(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	e := newEnv(t, srv)

	r := run(t.Context(), t, e, "list", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if r.stdout != "" || !strings.Contains(r.stderr, "No notes yet") {
		t.Errorf("stdout %q, stderr %q", r.stdout, r.stderr)
	}
	r = run(t.Context(), t, e, "list")
	if strings.TrimSpace(r.stdout) != "{\n  \"items\": [],\n  \"next_cursor\": null\n}" {
		t.Errorf("json for an empty list = %s", r.stdout)
	}
}

func TestListPagination(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Seed(5)
	e := newEnv(t, srv)

	r := run(t.Context(), t, e, "list", "--limit", "2")
	wantCode(t, r, cli.ExitOK)
	var page notes.Page
	if err := json.Unmarshal([]byte(r.stdout), &page); err != nil {
		t.Fatal(err)
	}
	if len(page.Items) != 2 || page.NextCursor == nil {
		t.Fatalf("first page = %+v, want 2 items and a next cursor", page)
	}

	r = run(t.Context(), t, e, "list", "--limit", "2", "--cursor", *page.NextCursor, "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if !strings.Contains(r.stdout, "Note 3") || !strings.Contains(r.stderr, "--cursor") {
		t.Errorf("second page: stdout %q stderr %q", r.stdout, r.stderr)
	}

	before := len(srv.Requests())
	r = run(t.Context(), t, e, "list", "--all", "--limit", "2")
	wantCode(t, r, cli.ExitOK)
	if err := json.Unmarshal([]byte(r.stdout), &page); err != nil {
		t.Fatal(err)
	}
	if len(page.Items) != 5 || page.NextCursor != nil || page.Items[0].Title != "Note 5" || page.Items[4].Title != "Note 1" {
		t.Errorf("--all = %+v, want all 5 newest first", page)
	}
	if got := len(srv.Requests()) - before; got != 3 {
		t.Errorf("--all --limit 2 made %d requests, want 3", got)
	}

	r = run(t.Context(), t, e, "list", "--all")
	wantCode(t, r, cli.ExitOK)
	reqs := srv.Requests()
	if q := reqs[len(reqs)-1].Query; q != "limit=100" {
		t.Errorf("--all without --limit sent %q, want limit=100", q)
	}
}

func TestGet(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	seeded := srv.Seed(1)
	e := newEnv(t, srv)

	r := run(t.Context(), t, e, "get", seeded[0].ID, "--output", "table")
	wantCode(t, r, cli.ExitOK)
	golden(t, "get_table", r.stdout)

	// Flags may come after the positional argument.
	r = run(t.Context(), t, e, "get", seeded[0].ID, "--output", "json")
	wantCode(t, r, cli.ExitOK)
	var n notes.Note
	if err := json.Unmarshal([]byte(r.stdout), &n); err != nil || n != seeded[0] {
		t.Errorf("get json = %+v (%v), want %+v", n, err, seeded[0])
	}
}

func TestGetNotFound(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	id := "01960000-0000-7000-8000-00000000ffff"

	r := run(t.Context(), t, newEnv(t, srv), "get", id)
	wantCode(t, r, cli.ExitNotFound)
	if r.stdout != "" {
		t.Errorf("stdout = %q, want nothing", r.stdout)
	}
	want := testApp + ": note \"" + id + "\" not found\nRun '" + testApp + " list' to see the IDs of existing notes.\n"
	if r.stderr != want {
		t.Errorf("stderr = %q, want %q", r.stderr, want)
	}
}

func TestCreate(t *testing.T) {
	t.Parallel()
	bodyFile := filepath.Join(t.TempDir(), "body.md")
	if err := os.WriteFile(bodyFile, []byte("# From a file\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	tests := []struct {
		name     string
		args     []string
		stdin    string
		wantBody string
	}{
		{"flag", []string{"--body", "Milk, eggs"}, "", "Milk, eggs"},
		{"no body", nil, "", ""},
		{"stdin via --body-file -", []string{"--body-file", "-"}, "hello from stdin\n", "hello from stdin\n"},
		{"stdin via --body -", []string{"--body", "-"}, "piped", "piped"},
		{"file", []string{"--body-file", bodyFile}, "", "# From a file\n"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			srv := apitest.New(t)
			e := newEnv(t, srv)
			e.stdin = tt.stdin

			args := append([]string{"create", "--title", "Groceries"}, tt.args...)
			r := run(t.Context(), t, e, args...)
			wantCode(t, r, cli.ExitOK)
			stored := srv.Notes()
			if len(stored) != 1 || stored[0].Title != "Groceries" || stored[0].Body != tt.wantBody {
				t.Fatalf("stored = %+v, want one note with body %q", stored, tt.wantBody)
			}
			var n notes.Note
			if err := json.Unmarshal([]byte(r.stdout), &n); err != nil || n.ID != stored[0].ID {
				t.Errorf("stdout = %s, want the created note as JSON", r.stdout)
			}
		})
	}
}

func TestCreateQuietAndTable(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	e := newEnv(t, srv)

	r := run(t.Context(), t, e, "create", "--title", "Draft", "--quiet", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if want := srv.Notes()[0].ID + "\n"; r.stdout != want || r.stderr != "" {
		t.Errorf("--quiet: stdout %q stderr %q, want only the ID", r.stdout, r.stderr)
	}

	r = run(t.Context(), t, e, "create", "--title", "Second", "--body", "Text", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if !strings.Contains(r.stderr, "Created note") || !strings.Contains(r.stdout, "Title    Second") {
		t.Errorf("table: stdout %q stderr %q", r.stdout, r.stderr)
	}
}

func TestUpdate(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	seeded := srv.Seed(1)
	e := newEnv(t, srv)
	id := seeded[0].ID

	r := run(t.Context(), t, e, "update", id, "--title", "Renamed")
	wantCode(t, r, cli.ExitOK)
	if got := srv.Notes()[0]; got.Title != "Renamed" || got.Body != seeded[0].Body {
		t.Errorf("after title update: %+v", got)
	}

	r = run(t.Context(), t, e, "update", id, "--body", "")
	wantCode(t, r, cli.ExitOK)
	if got := srv.Notes()[0]; got.Body != "" || got.Title != "Renamed" {
		t.Errorf("--body \"\" should clear the body only: %+v", got)
	}

	r = run(t.Context(), t, e, "update", "01960000-0000-7000-8000-00000000ffff", "--title", "x")
	wantCode(t, r, cli.ExitNotFound)
}

func TestDelete(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name        string
		args        []string
		stdin       string
		tty         bool
		wantCode    int
		wantDeleted bool
		wantStderr  string
	}{
		{"refuses without --yes when not a terminal", nil, "y\n", false, cli.ExitUsage, false, "pass --yes"},
		{"--yes", []string{"--yes"}, "", false, cli.ExitOK, true, ""},
		{"-y", []string{"-y"}, "", false, cli.ExitOK, true, ""},
		{"confirmed on a terminal", nil, "y\n", true, cli.ExitOK, true, "[y/N]"},
		{"declined on a terminal", nil, "n\n", true, cli.ExitOK, false, "Not deleted."},
		{"no answer on a terminal", nil, "", true, cli.ExitOK, false, "Not deleted."},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			srv := apitest.New(t)
			id := srv.Seed(1)[0].ID
			e := newEnv(t, srv)
			e.stdin, e.stdinTTY = tt.stdin, tt.tty

			r := run(t.Context(), t, e, append([]string{"delete", id}, tt.args...)...)
			wantCode(t, r, tt.wantCode)
			if deleted := len(srv.Notes()) == 0; deleted != tt.wantDeleted {
				t.Errorf("deleted = %v, want %v", deleted, tt.wantDeleted)
			}
			if !strings.Contains(r.stderr, tt.wantStderr) {
				t.Errorf("stderr = %q, want it to contain %q", r.stderr, tt.wantStderr)
			}
			for _, req := range srv.Requests() {
				if req.Method == http.MethodDelete && !tt.wantDeleted {
					t.Errorf("sent DELETE although the user did not confirm")
				}
			}
		})
	}
}

func TestDeleteOutput(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	ids := srv.Seed(2)
	e := newEnv(t, srv)

	r := run(t.Context(), t, e, "delete", ids[0].ID, "--yes")
	wantCode(t, r, cli.ExitOK)
	if r.stdout != "{\n  \"id\": \""+ids[0].ID+"\",\n  \"deleted\": true\n}\n" {
		t.Errorf("json stdout = %q", r.stdout)
	}
	r = run(t.Context(), t, e, "delete", ids[1].ID, "--yes", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if r.stdout != "" || !strings.Contains(r.stderr, "Deleted note") {
		t.Errorf("table: stdout %q stderr %q", r.stdout, r.stderr)
	}
	r = run(t.Context(), t, e, "delete", ids[1].ID, "--yes")
	wantCode(t, r, cli.ExitNotFound)
}

func TestUsageErrors(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Seed(1)
	tests := []struct {
		name string
		args []string
	}{
		{"no arguments", nil},
		{"unknown command", []string{"frobnicate"}},
		{"unknown global flag", []string{"--nope", "list"}},
		{"unknown command flag", []string{"list", "--nope"}},
		{"bad flag value", []string{"list", "--limit", "many"}},
		{"limit too small", []string{"list", "--limit", "0"}},
		{"limit too big", []string{"list", "--limit", "101"}},
		{"all and cursor", []string{"list", "--all", "--cursor", "abc"}},
		{"list takes no arguments", []string{"list", "extra"}},
		{"bad output", []string{"list", "--output", "xml"}},
		{"bad global output", []string{"--output", "yaml", "list"}},
		{"negative timeout", []string{"list", "--timeout", "-1s"}},
		{"bad api url flag", []string{"list", "--api-url", "ftp://example.com"}},
		{"get without id", []string{"get"}},
		{"get with two ids", []string{"get", "a", "b"}},
		{"get with unsafe id", []string{"get", "../version"}},
		{"create without title", []string{"create", "--body", "x"}},
		{"create with empty title", []string{"create", "--title", " "}},
		{"create with too long title", []string{"create", "--title", strings.Repeat("x", 201)}},
		{"create with body and body-file", []string{"create", "--title", "t", "--body", "x", "--body-file", "f"}},
		{"create with missing body file", []string{"create", "--title", "t", "--body-file", "/does/not/exist"}},
		{"update without fields", []string{"update", "some-id"}},
		{"completion without shell", []string{"completion"}},
		{"completion with unknown shell", []string{"completion", "tcsh"}},
		{"help for unknown command", []string{"help", "nope"}},
		{"help with two names", []string{"help", "list", "get"}},
		{"version with argument", []string{"version", "now"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			r := run(t.Context(), t, newEnv(t, srv), tt.args...)
			wantCode(t, r, cli.ExitUsage)
			if r.stdout != "" {
				t.Errorf("stdout = %q, want nothing (errors go to stderr)", r.stdout)
			}
			if r.stderr == "" {
				t.Error("stderr is empty, want a message")
			}
		})
	}
}

func TestTokenSentAndNeverPrinted(t *testing.T) {
	t.Parallel()
	const marker = "tok-3f9a1c2b7d-xyz" // a recognisable value to search the output for
	srv := apitest.New(t)
	srv.Token = marker
	srv.Seed(1)
	e := newEnv(t, srv)
	e.vars[config.EnvToken(testApp)] = marker

	var all strings.Builder
	for _, args := range [][]string{
		{"list"}, {"list", "--output", "table"}, {"get", "01960000-0000-7000-8000-000000000001"},
		{"get", "01960000-0000-7000-8000-00000000ffff"}, {"version", "--server"},
	} {
		r := run(t.Context(), t, e, args...)
		all.WriteString(r.stdout + r.stderr)
	}

	reqs := srv.Requests()
	if len(reqs) == 0 {
		t.Fatal("no requests reached the server")
	}
	for _, req := range reqs {
		if got := req.Header.Get("Authorization"); got != "Bearer "+marker {
			t.Errorf("%s %s: Authorization = %q", req.Method, req.Path, got)
		}
		if got := req.Header.Get("User-Agent"); got != testApp+"/1.2.3" {
			t.Errorf("User-Agent = %q", got)
		}
		if req.Header.Get("X-Request-ID") == "" {
			t.Error("no X-Request-ID sent")
		}
	}

	// A wrong token: exit 1, a hint naming the variable, and neither token printed.
	e.vars[config.EnvToken(testApp)] = "wrong-" + marker
	r := run(t.Context(), t, e, "list")
	all.WriteString(r.stdout + r.stderr)
	wantCode(t, r, cli.ExitError)
	if !strings.Contains(r.stderr, config.EnvToken(testApp)) {
		t.Errorf("stderr = %q, want a hint naming %s", r.stderr, config.EnvToken(testApp))
	}
	if strings.Contains(all.String(), marker) {
		t.Errorf("the token appeared in the output:\n%s", all.String())
	}
}

func TestTokenFromConfigFile(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Token = "file-token"
	e := env{vars: map[string]string{}, configDir: t.TempDir()}
	writeConfig(t, e.configDir, config.File{APIURL: srv.URL, Token: "file-token", Output: "table"}, 0o600)

	r := run(t.Context(), t, e, "list")
	wantCode(t, r, cli.ExitOK)
	if !strings.Contains(r.stderr, "No notes yet") {
		t.Errorf("output from the config file should be table: stdout %q stderr %q", r.stdout, r.stderr)
	}

	writeConfig(t, e.configDir, config.File{APIURL: srv.URL, Token: "file-token"}, 0o644)
	r = run(t.Context(), t, e, "list")
	wantCode(t, r, cli.ExitError)
	if !strings.Contains(r.stderr, "chmod 600") {
		t.Errorf("stderr = %q, want the chmod fix", r.stderr)
	}
}

func writeConfig(t *testing.T, dir string, f config.File, perm os.FileMode) {
	t.Helper()
	path := config.Path(dir, testApp)
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	b, err := json.Marshal(f)
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, b, 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, perm); err != nil {
		t.Fatal(err)
	}
}

func TestHelpGolden(t *testing.T) {
	t.Parallel()
	e := env{vars: map[string]string{}, configDir: t.TempDir()}

	r := run(t.Context(), t, e, "--help")
	wantCode(t, r, cli.ExitOK)
	golden(t, "help", r.stdout)
	if r2 := run(t.Context(), t, e, "help"); r2.stdout != r.stdout {
		t.Error("`help` and `--help` differ")
	}
	if r2 := run(t.Context(), t, e); r2.code != cli.ExitUsage || r2.stderr != r.stdout {
		t.Errorf("no arguments: want the help on stderr and exit 2, got %d", r2.code)
	}

	for _, cmd := range []string{"list", "get", "create", "update", "delete", "version", "completion"} {
		r := run(t.Context(), t, e, cmd, "--help")
		wantCode(t, r, cli.ExitOK)
		golden(t, "help_"+cmd, r.stdout)
		if r2 := run(t.Context(), t, e, "help", cmd); r2.stdout != r.stdout {
			t.Errorf("`help %s` and `%s --help` differ", cmd, cmd)
		}
		if r3 := run(t.Context(), t, e, cmd, "-h"); r3.stdout != r.stdout {
			t.Errorf("`%s -h` and `%s --help` differ", cmd, cmd)
		}
	}
}

func TestCompletionGolden(t *testing.T) {
	t.Parallel()
	e := env{vars: map[string]string{}, configDir: t.TempDir()}
	for _, sh := range []string{"bash", "zsh", "fish"} {
		r := run(t.Context(), t, e, "completion", sh)
		wantCode(t, r, cli.ExitOK)
		golden(t, "completion_"+sh, r.stdout)
	}
}

func TestVersion(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	e := newEnv(t, srv)

	for _, args := range [][]string{{"version", "--output", "table"}, {"--version", "--output", "table"}} {
		r := run(t.Context(), t, e, args...)
		wantCode(t, r, cli.ExitOK)
		if r.stdout != testApp+" 1.2.3 (commit abc1234)\n" {
			t.Errorf("%v: stdout = %q", args, r.stdout)
		}
	}
	r := run(t.Context(), t, e, "version", "--server")
	wantCode(t, r, cli.ExitOK)
	want := `{
  "version": "1.2.3",
  "commit": "abc1234",
  "server": {
    "version": "1.2.3",
    "commit": "abc1234",
    "url": "` + srv.URL + `"
  }
}
`
	if r.stdout != want {
		t.Errorf("version --server json = %s", r.stdout)
	}
	r = run(t.Context(), t, e, "version", "--server", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if !strings.Contains(r.stdout, "server 1.2.3 (commit abc1234) at "+srv.URL) {
		t.Errorf("version --server table = %q", r.stdout)
	}
}

func TestRuntimeErrors(t *testing.T) {
	t.Parallel()
	down := apitest.New(t)
	downURL := down.URL
	down.Close()

	failing := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("X-Request-ID", "req-500")
		http.Error(w, "<html>bad gateway</html>", http.StatusBadGateway)
	}))
	t.Cleanup(failing.Close)

	slow := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		select {
		case <-r.Context().Done():
		case <-time.After(2 * time.Second):
		}
	}))
	t.Cleanup(slow.Close)

	tests := []struct {
		name       string
		url        string
		args       []string
		wantStderr []string
	}{
		{"service down", downURL, nil, []string{"cannot reach the API", "Check that the service is running", "from env " + config.EnvAPIURL(testApp)}},
		{"server error", failing.URL, nil, []string{"502 Bad Gateway", "request id req-500", "try again later"}},
		{"timeout", slow.URL, []string{"--timeout", "50ms"}, []string{"did not answer in time", "--timeout"}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			e := env{vars: map[string]string{config.EnvAPIURL(testApp): tt.url}, configDir: t.TempDir()}
			r := run(t.Context(), t, e, append([]string{"list"}, tt.args...)...)
			wantCode(t, r, cli.ExitError)
			for _, w := range tt.wantStderr {
				if !strings.Contains(r.stderr, w) {
					t.Errorf("stderr = %q, want it to contain %q", r.stderr, w)
				}
			}
		})
	}
}

func TestConfigErrors(t *testing.T) {
	t.Parallel()
	e := env{vars: map[string]string{
		config.EnvAPIURL(testApp): "http://notes.example.com",
		config.EnvToken(testApp):  "t0ken",
	}, configDir: t.TempDir()}
	r := run(t.Context(), t, e, "list")
	wantCode(t, r, cli.ExitError)
	if !strings.Contains(r.stderr, "refusing to send the token over plain http") || strings.Contains(r.stderr, "t0ken") {
		t.Errorf("stderr = %q", r.stderr)
	}
}

func TestInterrupted(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	ctx, cancel := context.WithCancel(t.Context())
	cancel()

	r := run(ctx, t, newEnv(t, srv), "list")
	wantCode(t, r, cli.ExitInterrupted)
	if r.stderr != testApp+": interrupted\n" {
		t.Errorf("stderr = %q", r.stderr)
	}
}

func TestColor(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Seed(1)
	e := newEnv(t, srv)
	e.stdoutTTY, e.stderrTTY = true, true

	r := run(t.Context(), t, e, "list")
	if !strings.Contains(r.stdout, "\x1b[1mID") {
		t.Errorf("want a bold header on a terminal, got %q", r.stdout)
	}
	r = run(t.Context(), t, e, "list", "--no-color")
	if strings.Contains(r.stdout, "\x1b[") {
		t.Errorf("--no-color still coloured: %q", r.stdout)
	}
	r = run(t.Context(), t, e, "get", "nope")
	if !strings.HasPrefix(r.stderr, "\x1b[31m"+testApp+":") {
		t.Errorf("want a red error prefix on a terminal, got %q", r.stderr)
	}
	e.vars["NO_COLOR"] = "1"
	r = run(t.Context(), t, e, "get", "nope")
	if strings.Contains(r.stderr, "\x1b[") {
		t.Errorf("NO_COLOR still coloured: %q", r.stderr)
	}
}

func TestHostileServerOutputIsSanitized(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	e := newEnv(t, srv)
	r := run(t.Context(), t, e, "create", "--title", "evil\x1b]0;pwned\x07title", "--body", "line1\n\x1b[2Jline2", "--output", "table")
	wantCode(t, r, cli.ExitOK)
	if strings.ContainsRune(r.stdout, 0x1b) || strings.ContainsRune(r.stdout, 0x07) {
		t.Errorf("control characters reached the terminal: %q", r.stdout)
	}
	if !strings.Contains(r.stdout, "line1\n[2Jline2") {
		t.Errorf("body newlines should be kept: %q", r.stdout)
	}
}

func TestDoubleDash(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	e := newEnv(t, srv)
	// After "--" everything is positional, so "--yes" here is a second argument, not a flag.
	r := run(t.Context(), t, e, "delete", "--", "id-1", "--yes")
	wantCode(t, r, cli.ExitUsage)
	if !strings.Contains(r.stderr, "expected one note ID") {
		t.Errorf("stderr = %q", r.stderr)
	}
}
