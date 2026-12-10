package config_test

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	"placeholder.invalid/module/internal/config"
)

const app = "demo-cli"

func writeFile(t *testing.T, dir string, content string, perm os.FileMode) {
	t.Helper()
	path := config.Path(dir, app)
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(path, perm); err != nil {
		t.Fatal(err)
	}
}

func fileJSON(t *testing.T, f config.File) string {
	t.Helper()
	b, err := json.Marshal(f)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestEnvNames(t *testing.T) {
	t.Parallel()
	if got := config.EnvAPIURL("notes-cli"); got != "NOTES_CLI_API_URL" {
		t.Errorf("EnvAPIURL = %q", got)
	}
	if got := config.EnvToken("notes-cli"); got != "NOTES_CLI_TOKEN" {
		t.Errorf("EnvToken = %q", got)
	}
}

func TestPrecedence(t *testing.T) {
	t.Parallel()
	file := config.File{APIURL: "https://file.example.com", Token: "file-token", Output: "table", Timeout: "5s"}
	env := map[string]string{config.EnvAPIURL(app): "https://env.example.com", config.EnvToken(app): "env-token"}
	flags := config.Flags{APIURL: "https://flag.example.com", Output: "json", Timeout: 7 * time.Second}

	tests := []struct {
		name     string
		file     *config.File
		env      map[string]string
		flags    config.Flags
		want     config.Config
		wantFrom string
	}{
		{
			name: "defaults", want: config.Config{APIURL: config.DefaultAPIURL, Timeout: config.DefaultTimeout},
			wantFrom: "default",
		},
		{
			name: "file over defaults", file: &file,
			want:     config.Config{APIURL: "https://file.example.com", Token: "file-token", Output: "table", Timeout: 5 * time.Second},
			wantFrom: "file ",
		},
		{
			name: "env over file", file: &file, env: env,
			want:     config.Config{APIURL: "https://env.example.com", Token: "env-token", Output: "table", Timeout: 5 * time.Second},
			wantFrom: "env " + config.EnvAPIURL(app),
		},
		{
			name: "flags over env", file: &file, env: env, flags: flags,
			want:     config.Config{APIURL: "https://flag.example.com", Token: "env-token", Output: "json", Timeout: 7 * time.Second},
			wantFrom: "flag --api-url",
		},
		{
			name: "empty env vars count as unset", file: &file,
			env:      map[string]string{config.EnvAPIURL(app): "", config.EnvToken(app): ""},
			want:     config.Config{APIURL: "https://file.example.com", Token: "file-token", Output: "table", Timeout: 5 * time.Second},
			wantFrom: "file ",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			dir := t.TempDir()
			if tt.file != nil {
				writeFile(t, dir, fileJSON(t, *tt.file), 0o600)
			}
			got, err := config.Load(config.Input{App: app, Flags: tt.flags, Getenv: func(k string) string { return tt.env[k] }, ConfigDir: dir})
			if err != nil {
				t.Fatal(err)
			}
			if !strings.HasPrefix(got.APIURLFrom, tt.wantFrom) {
				t.Errorf("APIURLFrom = %q, want prefix %q", got.APIURLFrom, tt.wantFrom)
			}
			got.APIURLFrom = ""
			if got != tt.want {
				t.Errorf("Load() = %#v\nwant %#v", got, tt.want)
			}
		})
	}
}

func TestNoConfigDirAndNilGetenv(t *testing.T) {
	t.Parallel()
	got, err := config.Load(config.Input{App: app})
	if err != nil || got.APIURL != config.DefaultAPIURL {
		t.Fatalf("Load() = %v, %v", got, err)
	}
}

func TestFileErrors(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name    string
		content string
		perm    os.FileMode
		want    string
	}{
		{"readable by others", `{"token":"x"}`, 0o644, "chmod 600"},
		{"readable by group", `{"token":"x"}`, 0o640, "chmod 600"},
		{"not JSON", `api_url = "x"`, 0o600, "is not valid"},
		{"unknown field", `{"api_url":"https://a.example","tokn":"x"}`, 0o600, "unknown field"},
		{"bad timeout", `{"timeout":"soon"}`, 0o600, "not a duration"},
		{"bad output", `{"output":"yaml"}`, 0o600, "not supported"},
		{"zero timeout", `{"timeout":"0s"}`, 0o600, "must be positive"},
		{"bad url", `{"api_url":"notes.example.com"}`, 0o600, "not valid"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			if runtime.GOOS == "windows" && tt.perm != 0o600 {
				t.Skip("Unix permissions only")
			}
			dir := t.TempDir()
			writeFile(t, dir, tt.content, tt.perm)
			_, err := config.Load(config.Input{App: app, ConfigDir: dir})
			var ce *config.Error
			if !errors.As(err, &ce) || ce.Source != config.SourceFile {
				t.Fatalf("err = %v, want a config.Error from the file", err)
			}
			if !strings.Contains(err.Error(), tt.want) {
				t.Errorf("err = %q, want it to contain %q", err, tt.want)
			}
		})
	}
}

func TestConfigPathIsADirectory(t *testing.T) {
	t.Parallel()
	dir := t.TempDir()
	if err := os.MkdirAll(config.Path(dir, app), 0o700); err != nil {
		t.Fatal(err)
	}
	if _, err := config.Load(config.Input{App: app, ConfigDir: dir}); err == nil || !strings.Contains(err.Error(), "not a regular file") {
		t.Errorf("err = %v", err)
	}
}

func TestURLRules(t *testing.T) {
	t.Parallel()
	tests := []struct {
		url, token string
		wantErr    string // "" = valid
	}{
		{"https://notes.example.com", "t", ""},
		{"https://notes.example.com/api/", "t", ""},
		{"http://localhost:8080", "t", ""},
		{"http://127.0.0.1:8080", "t", ""},
		{"http://[::1]:8080", "t", ""},
		{"http://notes.example.com", "", ""},
		{"http://notes.example.com", "t", "refusing to send the token over plain http"},
		{"ftp://notes.example.com", "", "not valid"},
		{"https://", "", "not valid"},
		{"https://user:pass@notes.example.com", "", "must not contain credentials"},
		{"https://notes.example.com/?a=b", "", "query or fragment"},
		{"://bad", "", "not valid"},
	}
	for _, tt := range tests {
		t.Run(tt.url, func(t *testing.T) {
			t.Parallel()
			env := map[string]string{config.EnvToken(app): tt.token}
			_, err := config.Load(config.Input{App: app, Flags: config.Flags{APIURL: tt.url}, Getenv: func(k string) string { return env[k] }})
			if tt.wantErr == "" {
				if err != nil {
					t.Fatalf("unexpected error: %v", err)
				}
				return
			}
			var ce *config.Error
			if !errors.As(err, &ce) || ce.Source != config.SourceFlag || !strings.Contains(err.Error(), tt.wantErr) {
				t.Fatalf("err = %v, want a flag error containing %q", err, tt.wantErr)
			}
			if strings.Contains(err.Error(), "pass@") {
				t.Errorf("error repeats the credentials: %v", err)
			}
		})
	}
}

func TestStringRedactsToken(t *testing.T) {
	t.Parallel()
	c := config.Config{APIURL: "https://a.example", Token: "very-secret", Timeout: time.Second, APIURLFrom: "default"}
	for _, s := range []string{c.String(), fmt.Sprintf("%v", c), fmt.Sprintf("%+v", c), fmt.Sprintf("%#v", c)} {
		if strings.Contains(s, "very-secret") {
			t.Errorf("token leaked: %s", s)
		}
		if !strings.Contains(s, "redacted") {
			t.Errorf("want the token shown as redacted: %s", s)
		}
	}
	if s := (config.Config{}).String(); !strings.Contains(s, "token=unset") {
		t.Errorf("String() = %s", s)
	}
}
