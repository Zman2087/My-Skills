package config

import (
	"log/slog"
	"strings"
	"testing"
)

func env(m map[string]string) func(string) string {
	return func(k string) string { return m[k] }
}

func TestLoadDefaults(t *testing.T) {
	cfg, err := Load(env(map[string]string{"DATABASE_URL": "postgres://localhost:5432/db"}), BuildInfo{})
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.Port != 8080 || cfg.LogLevel != slog.LevelInfo || cfg.AppEnv != "dev" {
		t.Errorf("unexpected defaults: %+v", cfg)
	}
	if cfg.Version != "0.0.0-dev" || cfg.Commit != "unknown" {
		t.Errorf("version/commit defaults = %q/%q", cfg.Version, cfg.Commit)
	}
}

func TestLoadPrecedence(t *testing.T) {
	build := BuildInfo{Version: "1.2.3", Commit: "abc"}
	cfg, err := Load(env(map[string]string{"DATABASE_URL": "postgresql://localhost/db"}), build)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.Version != "1.2.3" || cfg.Commit != "abc" {
		t.Errorf("build info not used: %+v", cfg)
	}
	cfg, err = Load(env(map[string]string{
		"DATABASE_URL": "postgresql://localhost/db", "VERSION": "9.9.9", "GIT_COMMIT": "def",
		"PORT": "9000", "LOG_LEVEL": "debug", "APP_ENV": "prod",
	}), build)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.Version != "9.9.9" || cfg.Commit != "def" || cfg.Port != 9000 || cfg.LogLevel != slog.LevelDebug || cfg.AppEnv != "prod" {
		t.Errorf("env did not win: %+v", cfg)
	}
}

func TestLoadInvalid(t *testing.T) {
	tests := []struct {
		name string
		env  map[string]string
		want []string
	}{
		{"missing database url", map[string]string{}, []string{"DATABASE_URL is required"}},
		{"bad scheme hides secret", map[string]string{"DATABASE_URL": "mysql://u:secret@h/db"}, []string{"postgres:// or postgresql://"}}, //nolint:gosec // G101: fake credential; the test asserts it is never echoed
		{"everything wrong", map[string]string{"PORT": "x", "LOG_LEVEL": "loud", "APP_ENV": "staging"},
			[]string{"PORT", "LOG_LEVEL", "APP_ENV", "DATABASE_URL"}},
		{"port out of range", map[string]string{"PORT": "70000", "DATABASE_URL": "postgres://h/db"}, []string{"PORT"}},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			_, err := Load(env(tc.env), BuildInfo{})
			if err == nil {
				t.Fatal("expected an error")
			}
			for _, w := range tc.want {
				if !strings.Contains(err.Error(), w) {
					t.Errorf("error %q does not mention %q", err, w)
				}
			}
			if strings.Contains(err.Error(), "secret") {
				t.Errorf("error leaks the database password: %q", err)
			}
		})
	}
}
