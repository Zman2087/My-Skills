import { useId, useRef, useState, type SubmitEvent } from 'react';
import { ApiError } from '../api/client.ts';
import type { NoteFields } from '../api/types.ts';
import { BODY_MAX, TITLE_MAX, hasErrors, validateNote, type FieldErrors } from '../validation.ts';

interface NoteFormProps {
  initial?: NoteFields;
  submitLabel: string;
  busyLabel: string;
  /** Saves the note. Throw ApiError to show the server's message or field errors. */
  onSubmit: (fields: NoteFields) => Promise<void>;
  onCancel?: () => void;
  /** Move focus to the title when the form appears (used when editing). */
  focusOnMount?: boolean;
}

const EMPTY: NoteFields = { title: '', body: '' };

export function NoteForm({
  initial = EMPTY,
  submitLabel,
  busyLabel,
  onSubmit,
  onCancel,
  focusOnMount = false,
}: NoteFormProps) {
  const id = useId();
  const [fields, setFields] = useState<NoteFields>(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  function focusFirstError(errs: FieldErrors) {
    if (errs.title) titleRef.current?.focus();
    else if (errs.body) bodyRef.current?.focus();
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const clientErrors = validateNote(fields);
    setErrors(clientErrors);
    setFormError(null);
    if (hasErrors(clientErrors)) {
      focusFirstError(clientErrors);
      return;
    }
    setBusy(true);
    try {
      await onSubmit(fields);
      if (initial === EMPTY) setFields(EMPTY);
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const serverErrors: FieldErrors = {};
        const { title, body } = err.fieldErrors;
        if (title) serverErrors.title = title;
        if (body) serverErrors.body = body;
        setErrors(serverErrors);
        focusFirstError(serverErrors);
        if (!hasErrors(serverErrors)) setFormError(err.message);
      } else {
        setFormError(
          err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
        );
      }
    } finally {
      setBusy(false);
    }
  }

  const describedBy = (field: keyof NoteFields, error: string | undefined) =>
    [error ? `${id}-${field}-error` : null, `${id}-${field}-count`].filter(Boolean).join(' ');

  return (
    <form className="note-form" noValidate onSubmit={(e) => void handleSubmit(e)}>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <div className="field">
        <label htmlFor={`${id}-title`}>Title</label>
        <input
          id={`${id}-title`}
          ref={titleRef}
          name="title"
          type="text"
          autoComplete="off"
          // Focus moves here on purpose when someone chooses Edit.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus={focusOnMount}
          value={fields.title}
          aria-invalid={errors.title ? true : undefined}
          aria-describedby={describedBy('title', errors.title)}
          onChange={(e) => {
            setFields({ ...fields, title: e.target.value });
          }}
        />
        <div className="field-meta">
          {errors.title ? (
            <span id={`${id}-title-error`} className="field-error">
              {errors.title}
            </span>
          ) : (
            <span />
          )}
          <span
            id={`${id}-title-count`}
            className={fields.title.length > TITLE_MAX ? 'count over' : 'count'}
          >
            {fields.title.length} / {TITLE_MAX}
          </span>
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${id}-body`}>
          Note <span className="optional">optional</span>
        </label>
        <textarea
          id={`${id}-body`}
          ref={bodyRef}
          name="body"
          rows={5}
          value={fields.body}
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={describedBy('body', errors.body)}
          onChange={(e) => {
            setFields({ ...fields, body: e.target.value });
          }}
        />
        <div className="field-meta">
          {errors.body ? (
            <span id={`${id}-body-error`} className="field-error">
              {errors.body}
            </span>
          ) : (
            <span />
          )}
          <span
            id={`${id}-body-count`}
            className={fields.body.length > BODY_MAX ? 'count over' : 'count'}
          >
            {fields.body.length.toLocaleString('en')} / {BODY_MAX.toLocaleString('en')}
          </span>
        </div>
      </div>
      <div className="actions">
        <button type="submit" className="button primary" disabled={busy}>
          {busy ? busyLabel : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="button quiet" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
