package main

import (
	"bytes"
	"encoding/json"
	"os"
	"strings"
	"testing"

	"placeholder.invalid/module/internal/api/apitest"
	"placeholder.invalid/module/internal/config"
)

// TestRunWiring checks that run() wires the real environment, client and exit codes.
func TestRunWiring(t *testing.T) {
	srv := apitest.New(t)
	srv.Seed(1)
	t.Setenv(config.EnvAPIURL(appName), srv.URL)
	t.Setenv(config.EnvToken(appName), "")
	t.Setenv("XDG_CONFIG_HOME", t.TempDir()) // keep the developer's own config file out of the test
	t.Setenv("HOME", t.TempDir())

	var stdout, stderr bytes.Buffer
	code := run(t.Context(), []string{"list"}, strings.NewReader(""), &stdout, &stderr)
	if code != 0 {
		t.Fatalf("exit %d, stderr: %s", code, stderr.String())
	}
	var page struct {
		Items []json.RawMessage `json:"items"`
	}
	if err := json.Unmarshal(stdout.Bytes(), &page); err != nil || len(page.Items) != 1 {
		t.Errorf("stdout = %s (%v), want JSON with one note (stdout is not a terminal)", stdout.String(), err)
	}

	stdout.Reset()
	if code := run(t.Context(), []string{"get", "missing-id"}, strings.NewReader(""), &stdout, &stderr); code != 4 {
		t.Errorf("get missing-id: exit %d, want 4", code)
	}
	if code := run(t.Context(), []string{"version", "--output", "table"}, nil, &stdout, &stderr); code != 0 ||
		!strings.HasPrefix(stdout.String(), appName+" 0.0.0-dev") {
		t.Errorf("version: exit %d, stdout %q", code, stdout.String())
	}
}

func TestIsTerminal(t *testing.T) {
	t.Parallel()
	if isTerminal(&bytes.Buffer{}) {
		t.Error("a buffer is not a terminal")
	}
	f, err := os.CreateTemp(t.TempDir(), "out")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = f.Close() })
	if isTerminal(f) {
		t.Error("a regular file is not a terminal")
	}
	null, err := os.Open(os.DevNull)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = null.Close() })
	if isTerminal(null) {
		t.Error("the null device is not a terminal")
	}
}
