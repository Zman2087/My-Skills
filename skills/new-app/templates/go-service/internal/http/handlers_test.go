package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/google/uuid"

	"placeholder.invalid/module/internal/logging"
	"placeholder.invalid/module/internal/notes"
	"placeholder.invalid/module/internal/notes/notestest"
)

type fakePinger struct{ err error }

func (f fakePinger) Ping(context.Context) error { return f.err }

type testAPI struct {
	handler http.Handler
	repo    *notestest.Memory
	logs    *bytes.Buffer
}

func newTestAPI(t *testing.T, pingErr error) *testAPI {
	t.Helper()
	repo := notestest.NewMemory()
	logs := &bytes.Buffer{}
	h := NewHandler(Deps{
		Notes:   notes.NewService(repo),
		DB:      fakePinger{err: pingErr},
		Logger:  logging.New(logs, slog.LevelInfo),
		Version: "1.2.3",
		Commit:  "abc123",
	})
	return &testAPI{handler: h, repo: repo, logs: logs}
}

func (a *testAPI) do(t *testing.T, method, path, body string, headers ...string) *httptest.ResponseRecorder {
	t.Helper()
	var r io.Reader
	if body != "" {
		r = strings.NewReader(body)
	}
	req := httptest.NewRequestWithContext(context.Background(), method, path, r)
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	for i := 0; i+1 < len(headers); i += 2 {
		req.Header.Set(headers[i], headers[i+1])
	}
	rec := httptest.NewRecorder()
	a.handler.ServeHTTP(rec, req)
	return rec
}

func decode[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	var v T
	if err := json.Unmarshal(rec.Body.Bytes(), &v); err != nil {
		t.Fatalf("decode %q: %v", rec.Body.String(), err)
	}
	return v
}

// expectProblem checks the RFC 9457 shape and returns the problem.
func expectProblem(t *testing.T, rec *httptest.ResponseRecorder, status int, path string) Problem {
	t.Helper()
	if rec.Code != status {
		t.Fatalf("status = %d, want %d (body %s)", rec.Code, status, rec.Body.String())
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/problem+json" {
		t.Errorf("Content-Type = %q", ct)
	}
	p := decode[Problem](t, rec)
	if p.Status != status || p.Title == "" || p.Type == "" || p.Instance != path {
		t.Errorf("problem = %+v", p)
	}
	return p
}

func (a *testAPI) create(t *testing.T, title string) noteResponse {
	t.Helper()
	rec := a.do(t, http.MethodPost, "/v1/notes", `{"title":`+jsonString(title)+`,"body":"b"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create: %d %s", rec.Code, rec.Body.String())
	}
	return decode[noteResponse](t, rec)
}

func jsonString(s string) string {
	b, _ := json.Marshal(s)
	return string(b)
}

func TestOperationalEndpoints(t *testing.T) {
	api := newTestAPI(t, nil)

	rec := api.do(t, http.MethodGet, "/healthz", "")
	if rec.Code != http.StatusOK || decode[statusResponse](t, rec).Status != "ok" {
		t.Errorf("healthz: %d %s", rec.Code, rec.Body.String())
	}
	rec = api.do(t, http.MethodGet, "/readyz", "")
	if rec.Code != http.StatusOK || decode[statusResponse](t, rec).Status != "ok" {
		t.Errorf("readyz: %d %s", rec.Code, rec.Body.String())
	}
	rec = api.do(t, http.MethodGet, "/version", "")
	if v := decode[versionResponse](t, rec); v.Version != "1.2.3" || v.Commit != "abc123" {
		t.Errorf("version = %+v", v)
	}

	down := newTestAPI(t, errors.New("connection refused"))
	p := expectProblem(t, down.do(t, http.MethodGet, "/readyz", ""), http.StatusServiceUnavailable, "/readyz")
	if strings.Contains(p.Detail, "refused") {
		t.Errorf("readyz leaks internal error: %q", p.Detail)
	}
}

func TestCreateNote(t *testing.T) {
	api := newTestAPI(t, nil)
	rec := api.do(t, http.MethodPost, "/v1/notes", `{"title":"Hello","body":"World"}`)
	if rec.Code != http.StatusCreated {
		t.Fatalf("status = %d: %s", rec.Code, rec.Body.String())
	}
	n := decode[noteResponse](t, rec)
	if rec.Header().Get("Location") != "/v1/notes/"+n.ID {
		t.Errorf("Location = %q", rec.Header().Get("Location"))
	}
	if id, err := uuid.Parse(n.ID); err != nil || id.Version() != 7 {
		t.Errorf("id %q is not a UUIDv7", n.ID)
	}
	if n.Title != "Hello" || n.Body != "World" || n.CreatedAt.IsZero() || n.CreatedAt.Location().String() != "UTC" {
		t.Errorf("note = %+v", n)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Errorf("Content-Type = %q", ct)
	}
}

func TestCreateNoteErrors(t *testing.T) {
	tests := []struct {
		name   string
		body   string
		status int
		fields []string
	}{
		{"missing title", `{"body":"x"}`, http.StatusUnprocessableEntity, []string{"title"}},
		{"title too long", `{"title":"` + strings.Repeat("a", 201) + `"}`, http.StatusUnprocessableEntity, []string{"title"}},
		{"title wrong type", `{"title":123}`, http.StatusUnprocessableEntity, []string{"title"}},
		{"malformed json", `{"title":`, http.StatusBadRequest, nil},
		{"not an object", `[]`, http.StatusBadRequest, nil},
		{"unknown field", `{"title":"x","admin":true}`, http.StatusBadRequest, nil},
		{"trailing data", `{"title":"x"} {"title":"y"}`, http.StatusBadRequest, nil},
		{"empty body", ``, http.StatusBadRequest, nil},
	}
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			api := newTestAPI(t, nil)
			p := expectProblem(t, api.do(t, http.MethodPost, "/v1/notes", tc.body), tc.status, "/v1/notes")
			if tc.status == http.StatusUnprocessableEntity {
				if p.Type != ProblemTypeValidation || len(p.Errors) != len(tc.fields) || p.Errors[0].Field != tc.fields[0] || p.Errors[0].Message == "" {
					t.Errorf("validation problem = %+v", p)
				}
			} else if p.Type != "about:blank" || len(p.Errors) != 0 {
				t.Errorf("problem = %+v", p)
			}
		})
	}
}

func TestBodyTooLarge(t *testing.T) {
	api := newTestAPI(t, nil)
	big := `{"title":"x","body":"` + strings.Repeat("a", MaxBodyBytes) + `"}`
	expectProblem(t, api.do(t, http.MethodPost, "/v1/notes", big), http.StatusRequestEntityTooLarge, "/v1/notes")

	// Without Content-Length the limit is enforced while reading.
	req := httptest.NewRequestWithContext(context.Background(), http.MethodPost, "/v1/notes", io.MultiReader(strings.NewReader(big)))
	req.ContentLength = -1
	rec := httptest.NewRecorder()
	api.handler.ServeHTTP(rec, req)
	expectProblem(t, rec, http.StatusRequestEntityTooLarge, "/v1/notes")
}

func TestGetNote(t *testing.T) {
	api := newTestAPI(t, nil)
	n := api.create(t, "one")

	rec := api.do(t, http.MethodGet, "/v1/notes/"+n.ID, "")
	if rec.Code != http.StatusOK || decode[noteResponse](t, rec) != n {
		t.Errorf("get: %d %s", rec.Code, rec.Body.String())
	}
	missing := "/v1/notes/" + uuid.Must(uuid.NewV7()).String()
	expectProblem(t, api.do(t, http.MethodGet, missing, ""), http.StatusNotFound, missing)
	expectProblem(t, api.do(t, http.MethodGet, "/v1/notes/not-a-uuid", ""), http.StatusNotFound, "/v1/notes/not-a-uuid")
}

func TestListNotes(t *testing.T) {
	api := newTestAPI(t, nil)
	var ids []string
	for _, title := range []string{"a", "b", "c"} {
		ids = append(ids, api.create(t, title).ID)
	}

	rec := api.do(t, http.MethodGet, "/v1/notes?limit=2", "")
	first := decode[listResponse](t, rec)
	if rec.Code != http.StatusOK || len(first.Items) != 2 || first.NextCursor == nil {
		t.Fatalf("first page: %d %s", rec.Code, rec.Body.String())
	}
	if first.Items[0].ID != ids[2] || first.Items[1].ID != ids[1] {
		t.Errorf("not newest first: %+v", first.Items)
	}
	rec = api.do(t, http.MethodGet, "/v1/notes?limit=2&cursor="+*first.NextCursor, "")
	second := decode[listResponse](t, rec)
	if len(second.Items) != 1 || second.Items[0].ID != ids[0] || second.NextCursor != nil {
		t.Errorf("second page: %s", rec.Body.String())
	}
	if !strings.Contains(rec.Body.String(), `"next_cursor":null`) {
		t.Errorf("next_cursor must be null on the last page: %s", rec.Body.String())
	}

	empty := newTestAPI(t, nil)
	if body := empty.do(t, http.MethodGet, "/v1/notes", "").Body.String(); !strings.Contains(body, `"items":[]`) {
		t.Errorf("empty list must be [], got %s", body)
	}

	for _, q := range []string{"limit=0", "limit=abc", "limit=101", "cursor=garbage!"} {
		p := expectProblem(t, api.do(t, http.MethodGet, "/v1/notes?"+q, ""), http.StatusUnprocessableEntity, "/v1/notes")
		if len(p.Errors) != 1 {
			t.Errorf("%s: errors = %+v", q, p.Errors)
		}
	}
}

func TestUpdateNote(t *testing.T) {
	api := newTestAPI(t, nil)
	n := api.create(t, "before")
	path := "/v1/notes/" + n.ID

	rec := api.do(t, http.MethodPatch, path, `{"title":"after"}`)
	got := decode[noteResponse](t, rec)
	if rec.Code != http.StatusOK || got.Title != "after" || got.Body != n.Body || got.UpdatedAt.Before(n.UpdatedAt) {
		t.Errorf("patch: %d %s", rec.Code, rec.Body.String())
	}
	expectProblem(t, api.do(t, http.MethodPatch, path, `{"title":""}`), http.StatusUnprocessableEntity, path)
	expectProblem(t, api.do(t, http.MethodPatch, path, `{"title":`), http.StatusBadRequest, path)
	missing := "/v1/notes/" + uuid.Must(uuid.NewV7()).String()
	expectProblem(t, api.do(t, http.MethodPatch, missing, `{"title":"x"}`), http.StatusNotFound, missing)
	expectProblem(t, api.do(t, http.MethodPatch, "/v1/notes/bad", `{"title":"x"}`), http.StatusNotFound, "/v1/notes/bad")
}

func TestDeleteNote(t *testing.T) {
	api := newTestAPI(t, nil)
	n := api.create(t, "gone")
	path := "/v1/notes/" + n.ID
	if rec := api.do(t, http.MethodDelete, path, ""); rec.Code != http.StatusNoContent || rec.Body.Len() != 0 {
		t.Errorf("delete: %d %q", rec.Code, rec.Body.String())
	}
	expectProblem(t, api.do(t, http.MethodDelete, path, ""), http.StatusNotFound, path)
	expectProblem(t, api.do(t, http.MethodDelete, "/v1/notes/bad", ""), http.StatusNotFound, "/v1/notes/bad")
}

func TestUnknownRouteAndMethod(t *testing.T) {
	api := newTestAPI(t, nil)
	expectProblem(t, api.do(t, http.MethodGet, "/nope", ""), http.StatusNotFound, "/nope")
	rec := api.do(t, http.MethodPut, "/v1/notes", "")
	expectProblem(t, rec, http.StatusMethodNotAllowed, "/v1/notes")
	if allow := rec.Header().Get("Allow"); !strings.Contains(allow, "GET") || !strings.Contains(allow, "POST") {
		t.Errorf("Allow = %q", allow)
	}
}

func TestInternalErrorIsHidden(t *testing.T) {
	api := newTestAPI(t, nil)
	api.repo.Err = errors.New("pq: relation secret_table does not exist")
	rec := api.do(t, http.MethodGet, "/v1/notes", "", "X-Request-ID", "trace-500")
	p := expectProblem(t, rec, http.StatusInternalServerError, "/v1/notes")
	if strings.Contains(rec.Body.String(), "secret_table") || p.Detail == "" {
		t.Errorf("internal detail leaked or missing: %s", rec.Body.String())
	}
	if !strings.Contains(api.logs.String(), "secret_table") || !strings.Contains(api.logs.String(), `"request_id":"trace-500"`) {
		t.Errorf("error not logged with request id: %s", api.logs.String())
	}
}

func TestRequestIDAndSecurityHeaders(t *testing.T) {
	api := newTestAPI(t, nil)
	rec := api.do(t, http.MethodGet, "/healthz", "", "X-Request-ID", "abc-123")
	if got := rec.Header().Get("X-Request-ID"); got != "abc-123" {
		t.Errorf("request id not echoed: %q", got)
	}
	for h, want := range map[string]string{
		"X-Content-Type-Options": "nosniff",
		"Referrer-Policy":        "no-referrer",
		"Cache-Control":          "no-store",
	} {
		if got := rec.Header().Get(h); got != want {
			t.Errorf("%s = %q, want %q", h, got, want)
		}
	}

	// A hostile ID is replaced with a generated one.
	rec = api.do(t, http.MethodGet, "/healthz", "", "X-Request-ID", "bad id\twith spaces")
	if _, err := uuid.Parse(rec.Header().Get("X-Request-ID")); err != nil {
		t.Errorf("invalid request id not replaced: %q", rec.Header().Get("X-Request-ID"))
	}
	// Problems carry the headers too.
	if rec := api.do(t, http.MethodGet, "/nope", ""); rec.Header().Get("X-Content-Type-Options") != "nosniff" || rec.Header().Get("X-Request-ID") == "" {
		t.Errorf("headers missing on problem response: %v", rec.Header())
	}
}

func TestAccessLog(t *testing.T) {
	api := newTestAPI(t, nil)
	api.do(t, http.MethodGet, "/healthz", "", "X-Request-ID", "log-me")
	var line map[string]any
	if err := json.Unmarshal(bytes.TrimSpace(api.logs.Bytes()), &line); err != nil {
		t.Fatalf("access log is not one JSON line: %q", api.logs.String())
	}
	for _, k := range []string{"ts", "level", "msg", "request_id", "method", "path", "status", "duration_ms"} {
		if _, ok := line[k]; !ok {
			t.Errorf("access log missing %q: %v", k, line)
		}
	}
	if line["request_id"] != "log-me" || line["status"] != float64(200) || line["path"] != "/healthz" {
		t.Errorf("access log = %v", line)
	}
}

func TestPanicRecovery(t *testing.T) {
	logs := &bytes.Buffer{}
	log := logging.New(logs, slog.LevelInfo)
	h := requestID(accessLog(log)(recoverer(log)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) {
		panic("boom")
	}))))
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/x", nil))
	p := expectProblem(t, rec, http.StatusInternalServerError, "/x")
	if strings.Contains(rec.Body.String(), "boom") || p.Detail == "" {
		t.Errorf("panic value leaked: %s", rec.Body.String())
	}
	if !strings.Contains(logs.String(), "boom") || !strings.Contains(logs.String(), `"status":500`) {
		t.Errorf("panic not logged / access log status wrong: %s", logs.String())
	}

	abort := recoverer(log)(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { panic(http.ErrAbortHandler) }))
	defer func() {
		if err, ok := recover().(error); !ok || !errors.Is(err, http.ErrAbortHandler) {
			t.Errorf("ErrAbortHandler must propagate, got %v", err)
		}
	}()
	abort.ServeHTTP(httptest.NewRecorder(), httptest.NewRequestWithContext(context.Background(), http.MethodGet, "/x", nil))
}

func TestNewServerTimeouts(t *testing.T) {
	srv := NewServer(":0", http.NotFoundHandler(), slog.New(slog.DiscardHandler))
	if srv.ReadHeaderTimeout == 0 || srv.ReadTimeout == 0 || srv.WriteTimeout == 0 || srv.IdleTimeout == 0 {
		t.Errorf("server timeouts not set: %+v", srv)
	}
}
