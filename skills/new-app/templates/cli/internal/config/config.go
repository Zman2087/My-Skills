// Package config resolves the CLI's settings from, highest first: command-line flags,
// environment variables, the user's config file, then defaults. It never prints the token.
package config

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

// Defaults.
const (
	DefaultAPIURL  = "http://localhost:8080"
	DefaultTimeout = 30 * time.Second
)

// Output formats. An empty Output means "table on a terminal, json otherwise".
const (
	OutputTable = "table"
	OutputJSON  = "json"
)

// Where a setting came from, used in error messages so the user knows what to fix.
const (
	SourceFlag    = "flag"
	SourceEnv     = "env"
	SourceFile    = "file"
	SourceDefault = "default"
)

// maxFileSize bounds how much of the config file is read.
const maxFileSize = 64 << 10

// Config is the resolved configuration.
type Config struct {
	APIURL  string
	Token   string
	Output  string
	Timeout time.Duration
	// APIURLFrom describes where APIURL came from ("flag --api-url", "env X", "file P" or "default").
	APIURLFrom string
}

// String describes the config without the token, so it is safe to print or log.
func (c Config) String() string {
	shown := "unset"
	if c.Token != "" {
		shown = "set (redacted)"
	}
	return fmt.Sprintf("api_url=%s (from %s) token=%s output=%q timeout=%s", c.APIURL, c.APIURLFrom, shown, c.Output, c.Timeout)
}

// GoString keeps the token out of %#v as well.
func (c Config) GoString() string { return "config.Config{" + c.String() + "}" }

// Flags are the values given on the command line. Zero values mean "not given".
type Flags struct {
	APIURL  string
	Output  string
	Timeout time.Duration
}

// Input is everything Load reads. Getenv and ConfigDir are injected so tests control them.
type Input struct {
	App       string              // app name: the env var prefix and the config directory name
	Flags     Flags               // highest precedence
	Getenv    func(string) string // os.Getenv in main
	ConfigDir string              // os.UserConfigDir() in main; "" skips the config file
}

// Error is a configuration problem. Source says which layer the bad value came from.
type Error struct {
	Source string
	Msg    string
}

func (e *Error) Error() string { return e.Msg }

// File is the JSON config file format.
type File struct {
	APIURL  string `json:"api_url,omitempty"`
	Token   string `json:"token,omitempty"`
	Output  string `json:"output,omitempty"`
	Timeout string `json:"timeout,omitempty"`
}

// EnvPrefix turns an app name into its environment variable prefix: notes-cli -> NOTES_CLI.
func EnvPrefix(app string) string { return strings.ToUpper(strings.ReplaceAll(app, "-", "_")) }

// EnvAPIURL is the API URL variable for app.
func EnvAPIURL(app string) string { return EnvPrefix(app) + "_API_URL" }

// EnvToken is the token variable for app.
func EnvToken(app string) string { return EnvPrefix(app) + "_TOKEN" }

// Path is the config file location under dir (os.UserConfigDir()).
func Path(dir, app string) string { return filepath.Join(dir, app, "config.json") }

// Load resolves the configuration. Empty environment variables count as unset.
func Load(in Input) (Config, error) {
	cfg := Config{APIURL: DefaultAPIURL, Timeout: DefaultTimeout, APIURLFrom: SourceDefault}

	if in.ConfigDir != "" {
		path := Path(in.ConfigDir, in.App)
		f, err := ReadFile(path)
		if err != nil {
			return Config{}, err
		}
		if err := applyFile(&cfg, f, path); err != nil {
			return Config{}, err
		}
	}

	getenv := in.Getenv
	if getenv == nil {
		getenv = func(string) string { return "" }
	}
	if v := getenv(EnvAPIURL(in.App)); v != "" {
		cfg.APIURL, cfg.APIURLFrom = v, SourceEnv+" "+EnvAPIURL(in.App)
	}
	if v := getenv(EnvToken(in.App)); v != "" {
		cfg.Token = v
	}

	if in.Flags.APIURL != "" {
		cfg.APIURL, cfg.APIURLFrom = in.Flags.APIURL, SourceFlag+" --api-url"
	}
	if in.Flags.Output != "" {
		cfg.Output = in.Flags.Output
	}
	if in.Flags.Timeout != 0 {
		cfg.Timeout = in.Flags.Timeout
	}
	return cfg, validate(cfg)
}

// ReadFile reads the config file at path. A missing file is not an error (zero File).
// The file may hold a token, so on Unix it must not be readable by group or others.
func ReadFile(path string) (File, error) {
	path = filepath.Clean(path)
	info, err := os.Stat(path)
	if errors.Is(err, os.ErrNotExist) {
		return File{}, nil
	}
	if err != nil {
		return File{}, &Error{SourceFile, fmt.Sprintf("cannot read config file %s: %v", path, err)}
	}
	if !info.Mode().IsRegular() {
		return File{}, &Error{SourceFile, fmt.Sprintf("config file %s is not a regular file", path)}
	}
	if runtime.GOOS != "windows" && info.Mode().Perm()&0o077 != 0 {
		return File{}, &Error{SourceFile, fmt.Sprintf(
			"config file %s can be read by other users (mode %04o) and may hold a token; fix it with: chmod 600 %s",
			path, info.Mode().Perm(), path)}
	}
	fh, err := os.Open(path)
	if err != nil {
		return File{}, &Error{SourceFile, fmt.Sprintf("cannot read config file %s: %v", path, err)}
	}
	defer func() { _ = fh.Close() }()

	var f File
	dec := json.NewDecoder(io.LimitReader(fh, maxFileSize))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&f); err != nil {
		return File{}, &Error{SourceFile, fmt.Sprintf(
			"config file %s is not valid: %v (expected JSON like {\"api_url\": \"https://...\", \"token\": \"...\"})", path, err)}
	}
	return f, nil
}

func applyFile(cfg *Config, f File, path string) error {
	if f.APIURL != "" {
		cfg.APIURL, cfg.APIURLFrom = f.APIURL, SourceFile+" "+path
	}
	cfg.Token = f.Token
	cfg.Output = f.Output
	if f.Timeout != "" {
		d, err := time.ParseDuration(f.Timeout)
		if err != nil {
			return &Error{SourceFile, fmt.Sprintf("config file %s: timeout %q is not a duration (use e.g. \"30s\")", path, f.Timeout)}
		}
		cfg.Timeout = d
	}
	return nil
}

func validate(c Config) error {
	src := strings.Fields(c.APIURLFrom)[0]
	u, err := url.Parse(c.APIURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return &Error{src, fmt.Sprintf("API URL %q (from %s) is not valid; use an http:// or https:// URL such as %s",
			c.APIURL, c.APIURLFrom, DefaultAPIURL)}
	}
	if u.User != nil {
		return &Error{src, fmt.Sprintf("API URL (from %s) must not contain credentials; put the token in the environment or the config file instead",
			c.APIURLFrom)}
	}
	if u.RawQuery != "" || u.Fragment != "" {
		return &Error{src, fmt.Sprintf("API URL %q (from %s) must not have a query or fragment", c.APIURL, c.APIURLFrom)}
	}
	if c.Token != "" && u.Scheme == "http" && !isLoopback(u.Hostname()) {
		return &Error{src, fmt.Sprintf("refusing to send the token over plain http to %s (from %s); use an https:// URL (plain http is only allowed for localhost)",
			u.Host, c.APIURLFrom)}
	}
	switch c.Output {
	case "", OutputTable, OutputJSON:
	default:
		return &Error{SourceFile, fmt.Sprintf("output %q is not supported; use %q or %q", c.Output, OutputTable, OutputJSON)}
	}
	if c.Timeout <= 0 {
		return &Error{SourceFile, fmt.Sprintf("timeout must be positive, got %s", c.Timeout)}
	}
	return nil
}

func isLoopback(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}
