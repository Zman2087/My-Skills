// Package apitest is an in-memory fake of the notes service HTTP API for tests: the same
// routes, cursor pagination, problem+json errors and X-Request-ID echo, with deterministic
// IDs and timestamps so output can be compared with golden files.
package apitest

import (
	"crypto/subtle"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"strconv"
	"sync"
	"testing"
	"time"

	"placeholder.invalid/module/internal/notes"
)

// Epoch is the created_at of the first note; each later note is one minute newer.
var Epoch = time.Date(2026, 1, 2, 3, 4, 0, 0, time.UTC)

// Request is what the fake saw of one request.
type Request struct {
	Method, Path, Query string
	Header              http.Header
}

// Server is a running fake. Use its URL as the CLI's --api-url.
type Server struct {
	*httptest.Server

	// Token, when set, is required as "Authorization: Bearer <Token>" (401 otherwise).
	Token string

	mu       sync.Mutex
	notes    []notes.Note // oldest first
	seq      int
	requests []Request
}

// New starts a fake with no notes and closes it when the test ends.
func New(t testing.TB) *Server {
	t.Helper()
	s := &Server{}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /version", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, notes.Version{Version: "1.2.3", Commit: "abc1234"})
	})
	mux.HandleFunc("GET /v1/notes", s.list)
	mux.HandleFunc("POST /v1/notes", s.create)
	mux.HandleFunc("GET /v1/notes/{id}", s.get)
	mux.HandleFunc("PATCH /v1/notes/{id}", s.update)
	mux.HandleFunc("DELETE /v1/notes/{id}", s.delete)
	s.Server = httptest.NewServer(s.middleware(mux))
	t.Cleanup(s.Close)
	return s
}

// Seed adds n notes titled "Note 1" ... "Note n" and returns them oldest first.
func (s *Server) Seed(n int) []notes.Note {
	out := make([]notes.Note, 0, n)
	for i := range n {
		out = append(out, s.add(notes.Draft{Title: fmt.Sprintf("Note %d", i+1), Body: fmt.Sprintf("Body of note %d.", i+1)}))
	}
	return out
}

// Requests returns a copy of every request seen so far.
func (s *Server) Requests() []Request {
	s.mu.Lock()
	defer s.mu.Unlock()
	return slices.Clone(s.requests)
}

// Notes returns the stored notes, oldest first.
func (s *Server) Notes() []notes.Note {
	s.mu.Lock()
	defer s.mu.Unlock()
	return slices.Clone(s.notes)
}

func (s *Server) add(d notes.Draft) notes.Note {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.seq++
	ts := Epoch.Add(time.Duration(s.seq-1) * time.Minute)
	n := notes.Note{
		ID:    fmt.Sprintf("01960000-0000-7000-8000-%012d", s.seq),
		Title: d.Title, Body: d.Body, CreatedAt: ts, UpdatedAt: ts,
	}
	s.notes = append(s.notes, n)
	return n
}

func (s *Server) middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		s.mu.Lock()
		s.requests = append(s.requests, Request{Method: r.Method, Path: r.URL.Path, Query: r.URL.RawQuery, Header: r.Header.Clone()})
		token := s.Token
		s.mu.Unlock()
		if id := r.Header.Get("X-Request-ID"); id != "" {
			w.Header().Set("X-Request-ID", id)
		}
		got := []byte(r.Header.Get("Authorization"))
		if token != "" && subtle.ConstantTimeCompare(got, []byte("Bearer "+token)) != 1 {
			problem(w, r, http.StatusUnauthorized, "Missing or invalid bearer token.")
			return
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) list(w http.ResponseWriter, r *http.Request) {
	limit := notes.DefaultLimit
	if v := r.URL.Query().Get("limit"); v != "" {
		n, err := strconv.Atoi(v)
		if err != nil || n < 1 || n > notes.MaxLimit {
			problem(w, r, http.StatusUnprocessableEntity, "limit must be an integer between 1 and 100")
			return
		}
		limit = n
	}
	start := 0
	if c := r.URL.Query().Get("cursor"); c != "" {
		b, err := base64.RawURLEncoding.DecodeString(c)
		n, err2 := strconv.Atoi(string(b))
		if err != nil || err2 != nil || n < 0 {
			problem(w, r, http.StatusUnprocessableEntity, "cursor is not valid")
			return
		}
		start = n
	}
	s.mu.Lock()
	newest := slices.Clone(s.notes)
	s.mu.Unlock()
	slices.Reverse(newest)

	page := notes.Page{Items: []notes.Note{}}
	if start < len(newest) {
		end := min(start+limit, len(newest))
		page.Items = newest[start:end]
		if end < len(newest) {
			next := base64.RawURLEncoding.EncodeToString([]byte(strconv.Itoa(end)))
			page.NextCursor = &next
		}
	}
	writeJSON(w, http.StatusOK, page)
}

func (s *Server) create(w http.ResponseWriter, r *http.Request) {
	var d notes.Draft
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&d); err != nil {
		problem(w, r, http.StatusBadRequest, "The request body is not valid JSON.")
		return
	}
	if d.Title == "" {
		problem(w, r, http.StatusUnprocessableEntity, "title is required")
		return
	}
	n := s.add(d)
	w.Header().Set("Location", "/v1/notes/"+n.ID)
	writeJSON(w, http.StatusCreated, n)
}

func (s *Server) get(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	i := s.index(r.PathValue("id"))
	var n notes.Note
	if i >= 0 {
		n = s.notes[i]
	}
	s.mu.Unlock()
	if i < 0 {
		problem(w, r, http.StatusNotFound, "The note does not exist.")
		return
	}
	writeJSON(w, http.StatusOK, n)
}

func (s *Server) update(w http.ResponseWriter, r *http.Request) {
	var p notes.Patch
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&p); err != nil {
		problem(w, r, http.StatusBadRequest, "The request body is not valid JSON.")
		return
	}
	s.mu.Lock()
	i := s.index(r.PathValue("id"))
	var n notes.Note
	if i >= 0 {
		if p.Title != nil {
			s.notes[i].Title = *p.Title
		}
		if p.Body != nil {
			s.notes[i].Body = *p.Body
		}
		s.notes[i].UpdatedAt = s.notes[i].UpdatedAt.Add(time.Hour)
		n = s.notes[i]
	}
	s.mu.Unlock()
	if i < 0 {
		problem(w, r, http.StatusNotFound, "The note does not exist.")
		return
	}
	writeJSON(w, http.StatusOK, n)
}

func (s *Server) delete(w http.ResponseWriter, r *http.Request) {
	s.mu.Lock()
	i := s.index(r.PathValue("id"))
	if i >= 0 {
		s.notes = slices.Delete(s.notes, i, i+1)
	}
	s.mu.Unlock()
	if i < 0 {
		problem(w, r, http.StatusNotFound, "The note does not exist.")
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// index finds a note by ID; the caller holds s.mu.
func (s *Server) index(id string) int {
	return slices.IndexFunc(s.notes, func(n notes.Note) bool { return n.ID == id })
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func problem(w http.ResponseWriter, r *http.Request, status int, detail string) {
	w.Header().Set("Content-Type", "application/problem+json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"type": "about:blank", "title": http.StatusText(status), "status": status,
		"detail": detail, "instance": r.URL.Path,
	})
}
