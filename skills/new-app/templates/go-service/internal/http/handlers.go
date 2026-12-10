package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"

	"placeholder.invalid/module/internal/notes"
)

// Pinger reports whether a dependency (the database pool) is reachable.
type Pinger interface {
	Ping(ctx context.Context) error
}

// ReadyTimeout bounds the dependency check in /readyz.
const ReadyTimeout = 2 * time.Second

type handlers struct {
	notes   *notes.Service
	db      Pinger
	log     *slog.Logger
	version string
	commit  string
}

type statusResponse struct {
	Status string `json:"status"`
}

type versionResponse struct {
	Version string `json:"version"`
	Commit  string `json:"commit"`
}

// noteResponse is the wire form of a note.
type noteResponse struct {
	ID        string    `json:"id"`
	Title     string    `json:"title"`
	Body      string    `json:"body"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type listResponse struct {
	Items      []noteResponse `json:"items"`
	NextCursor *string        `json:"next_cursor"`
}

type createRequest struct {
	Title string `json:"title"`
	Body  string `json:"body"`
}

// updateRequest uses pointers so absent fields are left unchanged.
type updateRequest struct {
	Title *string `json:"title"`
	Body  *string `json:"body"`
}

func toResponse(n notes.Note) noteResponse {
	return noteResponse{ID: n.ID.String(), Title: n.Title, Body: n.Body, CreatedAt: n.CreatedAt.UTC(), UpdatedAt: n.UpdatedAt.UTC()}
}

func (h *handlers) healthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, statusResponse{Status: "ok"})
}

func (h *handlers) readyz(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), ReadyTimeout)
	defer cancel()
	if err := h.db.Ping(ctx); err != nil {
		h.log.WarnContext(r.Context(), "readiness check failed", "error", err.Error())
		writeProblem(w, r, http.StatusServiceUnavailable, "The database is not reachable.")
		return
	}
	writeJSON(w, http.StatusOK, statusResponse{Status: "ok"})
}

func (h *handlers) versionInfo(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, versionResponse{Version: h.version, Commit: h.commit})
}

func (h *handlers) listNotes(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	limit := 0
	if s := q.Get("limit"); s != "" {
		n, err := strconv.Atoi(s)
		if err != nil || n < 1 {
			writeValidationProblem(w, r, []notes.FieldError{{Field: "limit", Message: fmt.Sprintf("must be an integer between 1 and %d", notes.MaxLimit)}})
			return
		}
		limit = n
	}
	page, err := h.notes.List(r.Context(), limit, q.Get("cursor"))
	if err != nil {
		writeError(w, r, h.log, err)
		return
	}
	resp := listResponse{Items: make([]noteResponse, len(page.Items))}
	for i, n := range page.Items {
		resp.Items[i] = toResponse(n)
	}
	if page.NextCursor != "" {
		resp.NextCursor = &page.NextCursor
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *handlers) createNote(w http.ResponseWriter, r *http.Request) {
	var req createRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	n, err := h.notes.Create(r.Context(), notes.CreateInput(req))
	if err != nil {
		writeError(w, r, h.log, err)
		return
	}
	w.Header().Set("Location", "/v1/notes/"+n.ID.String())
	writeJSON(w, http.StatusCreated, toResponse(n))
}

func (h *handlers) getNote(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	n, err := h.notes.Get(r.Context(), id)
	if err != nil {
		writeError(w, r, h.log, err)
		return
	}
	writeJSON(w, http.StatusOK, toResponse(n))
}

func (h *handlers) updateNote(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	var req updateRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	n, err := h.notes.Update(r.Context(), id, notes.UpdateInput(req))
	if err != nil {
		writeError(w, r, h.log, err)
		return
	}
	writeJSON(w, http.StatusOK, toResponse(n))
}

func (h *handlers) deleteNote(w http.ResponseWriter, r *http.Request) {
	id, ok := pathID(w, r)
	if !ok {
		return
	}
	if err := h.notes.Delete(r.Context(), id); err != nil {
		writeError(w, r, h.log, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// pathID parses the {id} path segment. A malformed ID cannot exist, so it is a 404.
func pathID(w http.ResponseWriter, r *http.Request) (uuid.UUID, bool) {
	id, err := uuid.Parse(r.PathValue("id"))
	if err != nil {
		writeProblem(w, r, http.StatusNotFound, "The note does not exist.")
		return uuid.Nil, false
	}
	return id, true
}

// decodeJSON reads exactly one JSON object into dst, writing the problem response itself on failure:
// 413 for oversized bodies, 422 for wrongly typed fields, 400 for anything else malformed.
func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) bool {
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	err := dec.Decode(dst)
	if err == nil && !errors.Is(dec.Decode(&struct{}{}), io.EOF) {
		err = errors.New("body must contain a single JSON object")
	}
	if err == nil {
		return true
	}

	var (
		tooLarge *http.MaxBytesError
		typeErr  *json.UnmarshalTypeError
	)
	switch {
	case errors.As(err, &tooLarge):
		writeProblem(w, r, http.StatusRequestEntityTooLarge, fmt.Sprintf("The request body must be at most %d bytes.", tooLarge.Limit))
	case errors.As(err, &typeErr) && typeErr.Field != "":
		writeValidationProblem(w, r, []notes.FieldError{{Field: typeErr.Field, Message: "must be a " + typeErr.Type.String()}})
	case errors.Is(err, io.EOF):
		writeProblem(w, r, http.StatusBadRequest, "The request body is empty.")
	default:
		writeProblem(w, r, http.StatusBadRequest, "The request body is not valid JSON for this endpoint.")
	}
	return false
}
