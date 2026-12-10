// Package config loads and validates the service configuration from environment variables.
package config

import (
	"errors"
	"fmt"
	"log/slog"
	"net/url"
	"os"
	"strconv"
	"strings"
)

// Config is the validated runtime configuration. It is built once at startup.
type Config struct {
	Port        int
	LogLevel    slog.Level
	AppEnv      string
	DatabaseURL string
	Version     string
	Commit      string
}

// BuildInfo carries values stamped into the binary at build time (-ldflags -X).
// Environment variables win over them.
type BuildInfo struct {
	Version string
	Commit  string
}

// Load reads the configuration from getenv (os.Getenv in production) and validates it.
// It returns every problem at once so a misconfigured deploy fails with one clear message.
func Load(getenv func(string) string, build BuildInfo) (Config, error) {
	var errs []error
	cfg := Config{
		AppEnv:      orDefault(getenv("APP_ENV"), "dev"),
		DatabaseURL: getenv("DATABASE_URL"),
		Version:     firstNonEmpty(getenv("VERSION"), build.Version, "0.0.0-dev"),
		Commit:      firstNonEmpty(getenv("GIT_COMMIT"), build.Commit, "unknown"),
	}

	port, err := strconv.Atoi(orDefault(getenv("PORT"), "8080"))
	if err != nil || port < 1 || port > 65535 {
		errs = append(errs, fmt.Errorf("PORT must be an integer between 1 and 65535, got %q", getenv("PORT")))
	}
	cfg.Port = port

	if err := cfg.LogLevel.UnmarshalText([]byte(orDefault(getenv("LOG_LEVEL"), "info"))); err != nil {
		errs = append(errs, fmt.Errorf("LOG_LEVEL must be one of debug, info, warn, error, got %q", getenv("LOG_LEVEL")))
	}

	switch cfg.AppEnv {
	case "dev", "test", "prod":
	default:
		errs = append(errs, fmt.Errorf("APP_ENV must be one of dev, test, prod, got %q", cfg.AppEnv))
	}

	if cfg.DatabaseURL == "" {
		errs = append(errs, errors.New("DATABASE_URL is required"))
	} else if u, err := url.Parse(cfg.DatabaseURL); err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") {
		// Never echo the URL: it contains the database password.
		errs = append(errs, errors.New("DATABASE_URL must be a postgres:// or postgresql:// URL"))
	}

	if len(errs) > 0 {
		return Config{}, fmt.Errorf("invalid configuration: %w", errors.Join(errs...))
	}
	return cfg, nil
}

// FromEnv loads the configuration from the process environment.
func FromEnv(build BuildInfo) (Config, error) {
	return Load(os.Getenv, build)
}

func orDefault(v, def string) string {
	if strings.TrimSpace(v) == "" {
		return def
	}
	return strings.TrimSpace(v)
}

func firstNonEmpty(values ...string) string {
	for _, v := range values {
		if strings.TrimSpace(v) != "" {
			return strings.TrimSpace(v)
		}
	}
	return ""
}
