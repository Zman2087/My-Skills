import { useRef, useState } from 'react';
import { ApiError } from '../api/client.ts';
import type { Note, NoteFields } from '../api/types.ts';
import { NoteForm } from './NoteForm.tsx';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

interface NoteItemProps {
  note: Note;
  onSave: (id: string, fields: NoteFields) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

type Mode = 'view' | 'edit' | 'confirm-delete';

export function NoteItem({ note, onSave, onDelete }: NoteItemProps) {
  const [mode, setMode] = useState<Mode>('view');
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const editButton = useRef<HTMLButtonElement>(null);
  const headingId = `note-${note.id}`;
  const edited = note.updated_at !== note.created_at;

  function backToView() {
    setMode('view');
    // Return focus to where the person was once the view re-renders.
    requestAnimationFrame(() => editButton.current?.focus());
  }

  async function confirmDelete() {
    setDeleting(true);
    setError(null);
    try {
      await onDelete(note.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete the note.');
      setDeleting(false);
    }
  }

  if (mode === 'edit') {
    return (
      <li className="note editing">
        <h3 className="visually-hidden">Edit “{note.title}”</h3>
        <NoteForm
          initial={{ title: note.title, body: note.body }}
          submitLabel="Save changes"
          busyLabel="Saving…"
          focusOnMount
          onSubmit={async (fields) => {
            await onSave(note.id, fields);
            backToView();
          }}
          onCancel={backToView}
        />
      </li>
    );
  }

  return (
    <li className="note">
      <article aria-labelledby={headingId}>
        <header className="note-head">
          <h3 id={headingId}>{note.title}</h3>
          <p className="note-time">
            <time dateTime={note.created_at}>{dateFormat.format(new Date(note.created_at))}</time>
            {edited && <span> · edited</span>}
          </p>
        </header>
        {note.body && <p className="note-body">{note.body}</p>}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {mode === 'confirm-delete' ? (
          <div className="actions confirm" role="group" aria-label="Confirm delete">
            <span>Delete this note?</span>
            <button
              type="button"
              className="button danger"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
            <button
              type="button"
              className="button quiet"
              disabled={deleting}
              onClick={backToView}
              // Focus the safe choice first.
              // eslint-disable-next-line jsx-a11y/no-autofocus
              autoFocus
            >
              Keep it
            </button>
          </div>
        ) : (
          <div className="actions">
            <button
              ref={editButton}
              type="button"
              className="button quiet"
              aria-describedby={headingId}
              onClick={() => {
                setError(null);
                setMode('edit');
              }}
            >
              Edit
            </button>
            <button
              type="button"
              className="button quiet danger-text"
              aria-describedby={headingId}
              onClick={() => {
                setError(null);
                setMode('confirm-delete');
              }}
            >
              Delete
            </button>
          </div>
        )}
      </article>
    </li>
  );
}
