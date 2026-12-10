/** Limits mirrored from the notes API contract (api/openapi.yaml in the service templates). */
export const TITLE_MAX = 200;
export const BODY_MAX = 10_000;
export const LIMIT_DEFAULT = 20;
export const LIMIT_MAX = 100;
export const CURSOR_MAX = 512;

/** A note as the notes API returns it (snake_case wire names kept, so tool output matches the API docs). */
export interface Note {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly created_at: string;
  readonly updated_at: string;
}

export interface NoteInput {
  readonly title: string;
  readonly body?: string | undefined;
}

export interface NotePatch {
  readonly title?: string | undefined;
  readonly body?: string | undefined;
}

export interface NotePage {
  readonly items: readonly Note[];
  readonly next_cursor: string | null;
}

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

/**
 * What the MCP layer needs from the notes API. `HttpNotesApi` talks to the real service;
 * `MemoryNotesApi` (testing/) is the fake used in tests.
 */
export interface NotesApi {
  list(options: { limit?: number | undefined; cursor?: string | undefined }): Promise<NotePage>;
  /** @throws NotFoundError when no note has this id. */
  get(id: string): Promise<Note>;
  /** @throws ValidationError when the API rejects the fields. */
  create(input: NoteInput): Promise<Note>;
  /** @throws NotFoundError, ValidationError */
  update(id: string, patch: NotePatch): Promise<Note>;
  /** @throws NotFoundError */
  delete(id: string): Promise<void>;
}

export class NotFoundError extends Error {
  override name = 'NotFoundError';
  readonly id: string;
  constructor(id: string) {
    super(`note ${id} not found`);
    this.id = id;
  }
}

export class ValidationError extends Error {
  override name = 'ValidationError';
  readonly errors: readonly FieldError[];
  constructor(detail: string, errors: readonly FieldError[] = []) {
    super(errors.length > 0 ? errors.map((e) => `${e.field}: ${e.message}`).join('; ') : detail);
    this.errors = errors;
  }
}

/** Why a call to the notes API failed for reasons other than the caller's input. */
export type NotesApiFailure = 'auth' | 'unavailable' | 'timeout' | 'unexpected';

/** The notes API could not be reached, refused our credentials, or answered something we don't understand. */
export class NotesApiError extends Error {
  override name = 'NotesApiError';
  readonly kind: NotesApiFailure;
  readonly status: number | undefined;
  constructor(kind: NotesApiFailure, message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}
