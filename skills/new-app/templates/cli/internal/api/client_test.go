package api_test

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"placeholder.invalid/module/internal/api"
	"placeholder.invalid/module/internal/api/apitest"
	"placeholder.invalid/module/internal/notes"
)

func newClient(t *testing.T, url string, opts ...func(*api.Options)) *api.Client {
	t.Helper()
	o := api.Options{BaseURL: url, Timeout: 5 * time.Second, UserAgent: "test/1.0"}
	for _, f := range opts {
		f(&o)
	}
	c, err := api.New(o)
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func TestNewRejectsBadURL(t *testing.T) {
	t.Parallel()
	for _, u := range []string{"", "notes.example.com", "ftp://x", "http://"} {
		if _, err := api.New(api.Options{BaseURL: u}); err == nil {
			t.Errorf("New(%q) succeeded", u)
		}
	}
}

func TestCRUD(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	c := newClient(t, srv.URL)
	ctx := t.Context()

	created, err := c.Create(ctx, notes.Draft{Title: "First", Body: "Hello"})
	if err != nil {
		t.Fatal(err)
	}
	if created.ID == "" || created.Title != "First" || created.CreatedAt.IsZero() {
		t.Fatalf("Create() = %+v", created)
	}

	got, err := c.Get(ctx, created.ID)
	if err != nil || got != created {
		t.Fatalf("Get() = %+v, %v", got, err)
	}

	title := "Renamed"
	updated, err := c.Update(ctx, created.ID, notes.Patch{Title: &title})
	if err != nil || updated.Title != "Renamed" || updated.Body != "Hello" {
		t.Fatalf("Update() = %+v, %v", updated, err)
	}

	page, err := c.List(ctx, 10, "")
	if err != nil || len(page.Items) != 1 || page.NextCursor != nil {
		t.Fatalf("List() = %+v, %v", page, err)
	}

	if err = c.Delete(ctx, created.ID); err != nil {
		t.Fatal(err)
	}
	if _, err = c.Get(ctx, created.ID); !errors.Is(err, notes.ErrNotFound) {
		t.Fatalf("Get after delete: err = %v, want ErrNotFound", err)
	}

	v, err := c.Version(ctx)
	if err != nil || v.Version != "1.2.3" {
		t.Fatalf("Version() = %+v, %v", v, err)
	}
}

func TestListEmptyIsNotNil(t *testing.T) {
	t.Parallel()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"next_cursor":null}`))
	}))
	t.Cleanup(srv.Close)
	page, err := newClient(t, srv.URL).List(t.Context(), 0, "")
	if err != nil || page.Items == nil {
		t.Fatalf("List() = %#v, %v; want an empty, non-nil slice", page, err)
	}
}

func TestRequestHeadersAndPaths(t *testing.T) {
	t.Parallel()
	seen := make(chan *http.Request, 2)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		seen <- r.Clone(context.Background())
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`{"items":[],"next_cursor":null}`))
	}))
	t.Cleanup(srv.Close)

	c := newClient(t, srv.URL+"/prefix/", func(o *api.Options) { o.Token = "abc" })
	if _, err := c.List(t.Context(), 5, "cur/sor"); err != nil {
		t.Fatal(err)
	}
	got := <-seen
	if got.URL.Path != "/prefix/v1/notes" {
		t.Errorf("path = %q, want the base path kept", got.URL.Path)
	}
	if got.URL.Query().Get("limit") != "5" || got.URL.Query().Get("cursor") != "cur/sor" {
		t.Errorf("query = %q", got.URL.RawQuery)
	}
	if got.Header.Get("Authorization") != "Bearer abc" || got.Header.Get("User-Agent") != "test/1.0" {
		t.Errorf("headers = %v", got.Header)
	}
	if id := got.Header.Get("X-Request-ID"); len(id) != 32 {
		t.Errorf("X-Request-ID = %q, want 32 hex characters", id)
	}

	// No token configured: no Authorization header at all.
	if _, err := newClient(t, srv.URL).List(t.Context(), 0, ""); err != nil {
		t.Fatal(err)
	}
	got = <-seen
	if h, ok := got.Header["Authorization"]; ok {
		t.Errorf("Authorization sent without a token: %v", h)
	}
}

func TestIDIsPathEscaped(t *testing.T) {
	t.Parallel()
	paths := make(chan string, 1)
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		paths <- r.URL.EscapedPath()
		w.WriteHeader(http.StatusNotFound)
	}))
	t.Cleanup(srv.Close)
	_, err := newClient(t, srv.URL).Get(t.Context(), "../version")
	if raw := <-paths; raw != "/v1/notes/..%2Fversion" {
		t.Errorf("path = %q, want the ID escaped", raw)
	}
	if !errors.Is(err, notes.ErrNotFound) {
		t.Errorf("err = %v", err)
	}
}

func TestProblemErrors(t *testing.T) {
	t.Parallel()
	tests := []struct {
		name        string
		status      int
		contentType string
		body        string
		want        error
		wantMsg     []string
	}{
		{"not found", 404, "application/problem+json", `{"type":"about:blank","title":"Not Found","status":404,"detail":"The note does not exist."}`,
			notes.ErrNotFound, []string{"404 Not Found", "The note does not exist."}},
		{"validation", 422, "application/problem+json", `{"title":"Validation failed","status":422,"errors":[{"field":"title","message":"is required"}]}`,
			notes.ErrInvalid, []string{"Validation failed", "title: is required"}},
		{"bad request", 400, "application/problem+json", `{"title":"Bad Request","status":400}`, notes.ErrInvalid, nil},
		{"unauthorized", 401, "application/problem+json", `{"title":"Unauthorized","status":401}`, notes.ErrUnauthorized, nil},
		{"forbidden html", 403, "text/html", `<h1>nope</h1>`, notes.ErrUnauthorized, []string{"403 Forbidden"}},
		{"server error from proxy", 502, "text/html", `<h1>bad gateway</h1>`, notes.ErrServer, []string{"502 Bad Gateway", "request id rid-1"}},
		{"broken problem body", 500, "application/problem+json", `{`, notes.ErrServer, []string{"500 Internal Server Error"}},
		{"status line wins over body", 404, "application/problem+json", `{"status":200}`, notes.ErrNotFound, nil},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			t.Parallel()
			srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
				w.Header().Set("Content-Type", tt.contentType)
				w.Header().Set("X-Request-ID", "rid-1")
				w.WriteHeader(tt.status)
				_, _ = w.Write([]byte(tt.body))
			}))
			t.Cleanup(srv.Close)

			_, err := newClient(t, srv.URL).Get(t.Context(), "id-1")
			if !errors.Is(err, tt.want) {
				t.Fatalf("err = %v, want errors.Is %v", err, tt.want)
			}
			var pe *api.ProblemError
			if !errors.As(err, &pe) || pe.Status != tt.status || pe.RequestID != "rid-1" {
				t.Fatalf("err = %#v, want a ProblemError with status %d", err, tt.status)
			}
			for _, m := range tt.wantMsg {
				if !strings.Contains(err.Error(), m) {
					t.Errorf("message %q does not contain %q", err, m)
				}
			}
		})
	}
}

func TestUnexpectedStatusIsNotASentinel(t *testing.T) {
	t.Parallel()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusTeapot)
	}))
	t.Cleanup(srv.Close)
	err := newClient(t, srv.URL).Delete(t.Context(), "x")
	for _, s := range []error{notes.ErrNotFound, notes.ErrInvalid, notes.ErrUnauthorized, notes.ErrServer} {
		if errors.Is(err, s) {
			t.Errorf("418 matched %v", s)
		}
	}
}

func TestInvalidJSONResponse(t *testing.T) {
	t.Parallel()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_, _ = w.Write([]byte(`<html>`))
	}))
	t.Cleanup(srv.Close)
	if _, err := newClient(t, srv.URL).Get(t.Context(), "x"); err == nil || !strings.Contains(err.Error(), "not valid JSON") {
		t.Errorf("err = %v", err)
	}
}

func TestNetworkErrors(t *testing.T) {
	t.Parallel()
	down := httptest.NewServer(http.NotFoundHandler())
	downURL := down.URL
	down.Close()
	_, err := newClient(t, downURL).Get(t.Context(), "x")
	var ne *api.NetworkError
	if !errors.Is(err, notes.ErrUnreachable) || errors.Is(err, notes.ErrTimeout) || !errors.As(err, &ne) {
		t.Fatalf("err = %v, want ErrUnreachable", err)
	}
	if !strings.Contains(err.Error(), "cannot reach the API") {
		t.Errorf("message = %q", err)
	}

	slow := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) {
		select {
		case <-r.Context().Done():
		case <-time.After(2 * time.Second):
		}
	}))
	t.Cleanup(slow.Close)
	_, err = newClient(t, slow.URL, func(o *api.Options) { o.Timeout = 50 * time.Millisecond }).Get(t.Context(), "x")
	if !errors.Is(err, notes.ErrTimeout) || errors.Is(err, notes.ErrUnreachable) {
		t.Fatalf("err = %v, want ErrTimeout", err)
	}
	if !strings.Contains(err.Error(), "did not answer in time") {
		t.Errorf("message = %q", err)
	}
}

func TestCancellationPassesThrough(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	ctx, cancel := context.WithCancel(t.Context())
	cancel()
	if _, err := newClient(t, srv.URL).Get(ctx, "x"); !errors.Is(err, context.Canceled) {
		t.Fatalf("err = %v, want context.Canceled", err)
	}
}

func TestTokenNotInErrors(t *testing.T) {
	t.Parallel()
	srv := apitest.New(t)
	srv.Token = "right"
	_, err := newClient(t, srv.URL, func(o *api.Options) { o.Token = "wrong-secret" }).List(t.Context(), 0, "")
	if !errors.Is(err, notes.ErrUnauthorized) {
		t.Fatalf("err = %v", err)
	}
	if strings.Contains(err.Error(), "wrong-secret") {
		t.Errorf("token in error: %v", err)
	}
}
