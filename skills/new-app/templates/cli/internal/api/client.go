// Package api is the HTTP adapter for the notes service: it implements notes.Client against
// the service's /v1/notes API, turns RFC 9457 problem+json responses into typed errors and
// sends a bearer token when one is configured. It never logs or prints the token.
package api

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/tls"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"strconv"
	"strings"
	"time"

	"placeholder.invalid/module/internal/notes"
)

// Response size limits: a page of 100 notes at the maximum size is about 4 MiB.
const (
	maxBodyBytes    = 8 << 20
	maxProblemBytes = 64 << 10
)

// Options configure a Client.
type Options struct {
	BaseURL   string        // e.g. https://notes.example.com; a path prefix is kept
	Token     string        // sent as "Authorization: Bearer <token>" when not empty
	Timeout   time.Duration // whole-request timeout, including reading the body
	UserAgent string        // "<app>/<version>"
	// HTTPClient replaces the default client (tests). Its Timeout is left alone.
	HTTPClient *http.Client
}

// Client talks to the notes service. It is safe for concurrent use.
type Client struct {
	base  *url.URL
	token string
	ua    string
	http  *http.Client
}

var _ notes.Client = (*Client)(nil)

// New validates opts and returns a Client.
func New(opts Options) (*Client, error) {
	u, err := url.Parse(opts.BaseURL)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, fmt.Errorf("invalid API URL %q", opts.BaseURL)
	}
	u.Path = strings.TrimRight(u.Path, "/")
	u.RawPath = ""
	hc := opts.HTTPClient
	if hc == nil {
		hc = newHTTPClient(opts.Timeout)
	}
	return &Client{base: u, token: opts.Token, ua: opts.UserAgent, http: hc}, nil
}

func newHTTPClient(timeout time.Duration) *http.Client {
	tr := &http.Transport{
		Proxy:                 http.ProxyFromEnvironment, // honours HTTPS_PROXY / NO_PROXY
		DialContext:           (&net.Dialer{Timeout: 10 * time.Second, KeepAlive: 30 * time.Second}).DialContext,
		ForceAttemptHTTP2:     true,
		MaxIdleConns:          10,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   10 * time.Second,
		ExpectContinueTimeout: time.Second,
		TLSClientConfig:       &tls.Config{MinVersion: tls.VersionTLS12},
	}
	return &http.Client{Timeout: timeout, Transport: tr}
}

// List returns one page of notes, newest first. limit 0 uses the service default.
func (c *Client) List(ctx context.Context, limit int, cursor string) (notes.Page, error) {
	q := url.Values{}
	if limit > 0 {
		q.Set("limit", strconv.Itoa(limit))
	}
	if cursor != "" {
		q.Set("cursor", cursor)
	}
	var p notes.Page
	err := c.do(ctx, http.MethodGet, "/v1/notes", q, nil, http.StatusOK, &p)
	if p.Items == nil {
		p.Items = []notes.Note{}
	}
	return p, err
}

// Get returns one note.
func (c *Client) Get(ctx context.Context, id string) (notes.Note, error) {
	var n notes.Note
	err := c.do(ctx, http.MethodGet, notePath(id), nil, nil, http.StatusOK, &n)
	return n, err
}

// Create adds a note and returns it as stored.
func (c *Client) Create(ctx context.Context, d notes.Draft) (notes.Note, error) {
	var n notes.Note
	err := c.do(ctx, http.MethodPost, "/v1/notes", nil, d, http.StatusCreated, &n)
	return n, err
}

// Update changes the fields set in p and returns the note as stored.
func (c *Client) Update(ctx context.Context, id string, p notes.Patch) (notes.Note, error) {
	var n notes.Note
	err := c.do(ctx, http.MethodPatch, notePath(id), nil, p, http.StatusOK, &n)
	return n, err
}

// Delete removes a note.
func (c *Client) Delete(ctx context.Context, id string) error {
	return c.do(ctx, http.MethodDelete, notePath(id), nil, nil, http.StatusNoContent, nil)
}

// Version returns the service's build information (GET /version).
func (c *Client) Version(ctx context.Context) (notes.Version, error) {
	var v notes.Version
	err := c.do(ctx, http.MethodGet, "/version", nil, nil, http.StatusOK, &v)
	return v, err
}

func notePath(id string) string { return "/v1/notes/" + url.PathEscape(id) }

// do sends one request and decodes a successful JSON response into out (when not nil).
func (c *Client) do(ctx context.Context, method, path string, q url.Values, in any, want int, out any) error {
	// path is already escaped (IDs go through url.PathEscape), so set both forms.
	u := *c.base
	u.RawPath = c.base.EscapedPath() + path
	unescaped, err := url.PathUnescape(u.RawPath)
	if err != nil {
		return fmt.Errorf("build request path: %w", err)
	}
	u.Path = unescaped
	u.RawQuery = q.Encode()

	var body io.Reader
	if in != nil {
		b, encErr := json.Marshal(in)
		if encErr != nil {
			return fmt.Errorf("encode request: %w", encErr)
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, u.String(), body)
	if err != nil {
		return fmt.Errorf("build request: %w", err)
	}
	reqID := newRequestID()
	req.Header.Set("Accept", "application/json, application/problem+json")
	req.Header.Set("User-Agent", c.ua)
	req.Header.Set("X-Request-ID", reqID)
	if in != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if c.token != "" {
		req.Header.Set("Authorization", "Bearer "+c.token)
	}

	resp, err := c.http.Do(req)
	if err != nil {
		return transportError(ctx, method, c.base, err)
	}
	defer func() { _ = resp.Body.Close() }()
	if id := resp.Header.Get("X-Request-ID"); id != "" {
		reqID = id
	}

	if resp.StatusCode != want {
		return problemFromResponse(resp, method, path, reqID)
	}
	if out == nil {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, maxBodyBytes))
		return nil
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, maxBodyBytes)).Decode(out); err != nil {
		return fmt.Errorf("%s %s: the API sent a response that is not valid JSON (request id %s): %w", method, path, reqID, err)
	}
	return nil
}

// transportError explains a failure to reach the service. Cancellation is passed through
// unchanged so callers can tell an interrupt from a network problem.
func transportError(ctx context.Context, method string, base *url.URL, err error) error {
	if ctxErr := ctx.Err(); ctxErr != nil {
		return ctxErr
	}
	var ue *url.Error
	if errors.As(err, &ue) && ue.Timeout() {
		return &NetworkError{Method: method, Host: base.Host, Err: err, Timeout: true}
	}
	return &NetworkError{Method: method, Host: base.Host, Err: err}
}

// NetworkError means the service could not be reached or did not answer in time.
type NetworkError struct {
	Method  string
	Host    string
	Timeout bool
	Err     error
}

func (e *NetworkError) Error() string {
	if e.Timeout {
		return fmt.Sprintf("the API at %s did not answer in time", e.Host)
	}
	return fmt.Sprintf("cannot reach the API at %s: %v", e.Host, rootCause(e.Err))
}

func (e *NetworkError) Unwrap() error { return e.Err }

// Is makes errors.Is match notes.ErrTimeout or notes.ErrUnreachable.
func (e *NetworkError) Is(target error) bool {
	if e.Timeout {
		return target == notes.ErrTimeout
	}
	return target == notes.ErrUnreachable
}

func rootCause(err error) error {
	var ue *url.Error
	if errors.As(err, &ue) {
		return ue.Err
	}
	return err
}

// newRequestID returns 16 random bytes as hex, which the service accepts as X-Request-ID.
func newRequestID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b) // crypto/rand.Read never returns an error (Go 1.24+)
	return hex.EncodeToString(b)
}
