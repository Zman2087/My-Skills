import { useEffect, useState } from 'react';
import { ApiError, type NotesApi } from './api/client.ts';
import type { Note, NoteFields } from './api/types.ts';
import { NoteForm } from './components/NoteForm.tsx';
import { NoteItem } from './components/NoteItem.tsx';

const PAGE_SIZE = 20;

type LoadState = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; message: string };

const messageOf = (err: unknown) =>
  err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';

export function App({ api }: { api: NotesApi }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');

  const [reloadKey, setReloadKey] = useState(0);

  // First page; runs again when someone chooses "Try again" (reloadKey).
  useEffect(() => {
    let cancelled = false;
    api.list({ limit: PAGE_SIZE }).then(
      (page) => {
        if (cancelled) return;
        setNotes(page.items);
        setCursor(page.next_cursor);
        setLoad({ kind: 'ready' });
      },
      (err: unknown) => {
        if (!cancelled) setLoad({ kind: 'error', message: messageOf(err) });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [api, reloadKey]);

  async function loadMore() {
    if (!cursor) return;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const page = await api.list({ limit: PAGE_SIZE, cursor });
      setNotes((current) => [...current, ...page.items]);
      setCursor(page.next_cursor);
      setAnnouncement(`Loaded ${page.items.length} more notes.`);
    } catch (err) {
      setMoreError(messageOf(err));
    } finally {
      setLoadingMore(false);
    }
  }

  async function create(fields: NoteFields) {
    const note = await api.create(fields);
    setNotes((current) => [note, ...current]);
    setAnnouncement(`Added “${note.title}”.`);
  }

  async function save(id: string, fields: NoteFields) {
    const note = await api.update(id, fields);
    setNotes((current) => current.map((n) => (n.id === id ? note : n)));
    setAnnouncement(`Saved “${note.title}”.`);
  }

  async function remove(id: string) {
    await api.remove(id);
    setNotes((current) => current.filter((n) => n.id !== id));
    setAnnouncement('Note deleted.');
  }

  return (
    <>
      <a className="skip-link" href="#notes">
        Skip to notes
      </a>
      <header className="masthead">
        <div className="wrap">
          <p className="eyebrow">{'{{APP_NAME}}'}</p>
          <h1>Notes</h1>
          <p className="lede">Short notes, kept in order. The newest is always on top.</p>
        </div>
      </header>

      <main className="wrap layout">
        <section className="composer" aria-labelledby="new-note-heading">
          <h2 id="new-note-heading">New note</h2>
          <NoteForm submitLabel="Add note" busyLabel="Adding…" onSubmit={create} />
        </section>

        <section id="notes" className="notes" aria-labelledby="notes-heading" tabIndex={-1}>
          <div className="notes-head">
            <h2 id="notes-heading">All notes</h2>
            {load.kind === 'ready' && notes.length > 0 && (
              <p className="count-label">
                {notes.length}
                {cursor ? '+' : ''} {notes.length === 1 ? 'note' : 'notes'}
              </p>
            )}
          </div>

          {load.kind === 'loading' && (
            <p className="placeholder" role="status">
              Loading notes…
            </p>
          )}
          {load.kind === 'error' && (
            <div className="banner" role="alert">
              <p>{load.message}</p>
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setLoad({ kind: 'loading' });
                  setReloadKey((k) => k + 1);
                }}
              >
                Try again
              </button>
            </div>
          )}
          {load.kind === 'ready' && notes.length === 0 && (
            <p className="placeholder">No notes yet. Your first one will appear here.</p>
          )}

          {notes.length > 0 && (
            <ol className="note-list">
              {notes.map((note) => (
                <NoteItem key={note.id} note={note} onSave={save} onDelete={remove} />
              ))}
            </ol>
          )}

          {moreError && (
            <p className="form-error" role="alert">
              {moreError}
            </p>
          )}
          {load.kind === 'ready' && cursor && (
            <div className="more">
              <button
                type="button"
                className="button secondary"
                disabled={loadingMore}
                onClick={() => void loadMore()}
              >
                {loadingMore ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </section>
      </main>

      <div className="visually-hidden" aria-live="polite">
        {announcement}
      </div>
    </>
  );
}
