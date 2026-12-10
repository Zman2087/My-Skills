package httpapi

import (
	"log/slog"
	"net/http"
	"time"

	"placeholder.invalid/module/internal/notes"
)

// Deps are the collaborators the HTTP layer needs. main wires them.
type Deps struct {
	Notes   *notes.Service
	DB      Pinger
	Logger  *slog.Logger
	Version string
	Commit  string
}

// NewHandler returns the complete HTTP handler: routes wrapped in the middleware chain
// request ID -> access log -> panic recovery -> security headers -> body size limit.
func NewHandler(d Deps) http.Handler {
	h := &handlers{notes: d.Notes, db: d.DB, log: d.Logger, version: d.Version, commit: d.Commit}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /healthz", h.healthz)
	mux.HandleFunc("GET /readyz", h.readyz)
	mux.HandleFunc("GET /version", h.versionInfo)
	mux.HandleFunc("GET /v1/notes", h.listNotes)
	mux.HandleFunc("POST /v1/notes", h.createNote)
	mux.HandleFunc("GET /v1/notes/{id}", h.getNote)
	mux.HandleFunc("PATCH /v1/notes/{id}", h.updateNote)
	mux.HandleFunc("DELETE /v1/notes/{id}", h.deleteNote)

	var handler http.Handler = problemRouter{mux}
	handler = bodyLimit(MaxBodyBytes)(handler)
	handler = securityHeaders(handler)
	handler = recoverer(d.Logger)(handler)
	handler = accessLog(d.Logger)(handler)
	handler = requestID(handler)
	return handler
}

// problemRouter serves matched routes through the mux and renders the mux's own
// 404 Not Found / 405 Method Not Allowed answers as problem+json (keeping the Allow header).
type problemRouter struct{ mux *http.ServeMux }

func (p problemRouter) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	h, pattern := p.mux.Handler(r)
	if pattern != "" {
		p.mux.ServeHTTP(w, r)
		return
	}
	// No route matched. Let the mux's fallback set its status (and Allow header), then replace its body.
	capture := &headerCapture{header: w.Header()}
	h.ServeHTTP(capture, r)
	status := capture.status
	if status == 0 {
		status = http.StatusNotFound
	}
	detail := "No route matches this path."
	if status == http.StatusMethodNotAllowed {
		detail = "This method is not allowed on this path."
	}
	writeProblem(w, r, status, detail)
}

// headerCapture records the status code and shares headers, discarding the body.
type headerCapture struct {
	header http.Header
	status int
}

func (c *headerCapture) Header() http.Header         { return c.header }
func (c *headerCapture) Write(b []byte) (int, error) { return len(b), nil }
func (c *headerCapture) WriteHeader(code int)        { c.status = code }

// NewServer returns an http.Server with the timeouts every service must set.
func NewServer(addr string, handler http.Handler, log *slog.Logger) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           handler,
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      15 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    64 << 10,
		ErrorLog:          slog.NewLogLogger(log.Handler(), slog.LevelWarn),
	}
}
