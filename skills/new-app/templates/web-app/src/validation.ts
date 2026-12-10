import type { NoteFields } from './api/types.ts';

// Mirrors the API's rules (api/openapi.yaml) so people get feedback before a round trip.
// The server stays the authority: its 422 field errors are shown the same way.
export const TITLE_MAX = 200;
export const BODY_MAX = 10_000;

export type FieldErrors = Partial<Record<keyof NoteFields, string>>;

export function validateNote(fields: NoteFields): FieldErrors {
  const errors: FieldErrors = {};
  if (fields.title.trim().length === 0) errors.title = 'Give the note a title.';
  else if (fields.title.length > TITLE_MAX)
    errors.title = `Keep the title to ${TITLE_MAX} characters or fewer.`;
  if (fields.body.length > BODY_MAX)
    errors.body = `Keep the note to ${BODY_MAX} characters or fewer.`;
  return errors;
}

export const hasErrors = (errors: FieldErrors): boolean => Object.keys(errors).length > 0;
