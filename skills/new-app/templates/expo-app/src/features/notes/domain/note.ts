/** A note, in the app's own shape (camelCase, Date objects). The API's wire format is mapped in data/. */
export interface Note {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}

/** One page of notes, newest first. `nextCursor` is null on the last page. */
export interface NotePage {
  items: Note[];
  nextCursor: string | null;
}

/** What a person types to create a note. */
export interface NoteDraft {
  title: string;
  body: string;
}

// Mirrors the API's rules (api/openapi.yaml) for instant feedback; the server stays the authority (422).
export const TITLE_MAX = 200;
export const BODY_MAX = 10_000;

export type DraftErrors = Partial<Record<keyof NoteDraft, string>>;

/** Checks a draft against the API's rules. Returns an empty object when it is valid. */
export function validateDraft(draft: NoteDraft): DraftErrors {
  const errors: DraftErrors = {};
  if (draft.title.trim().length === 0) errors.title = 'Give the note a title.';
  else if (draft.title.length > TITLE_MAX) {
    errors.title = `Keep the title to ${TITLE_MAX} characters or fewer.`;
  }
  if (draft.body.length > BODY_MAX)
    errors.body = `Keep the note to ${BODY_MAX} characters or fewer.`;
  return errors;
}

export const hasErrors = (errors: DraftErrors): boolean => Object.keys(errors).length > 0;
