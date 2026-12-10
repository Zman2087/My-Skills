export const TITLE_MAX = 200;
export const BODY_MAX = 10_000;
export const LIMIT_DEFAULT = 20;
export const LIMIT_MAX = 100;

export interface Note {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface NoteInput {
  readonly title: string;
  readonly body?: string | undefined;
}

export interface NotePatch {
  readonly title?: string | undefined;
  readonly body?: string | undefined;
}

export interface Page {
  readonly items: readonly Note[];
  readonly nextCursor: string | null;
}

export interface FieldError {
  readonly field: string;
  readonly message: string;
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
  constructor(errors: readonly FieldError[]) {
    super(errors.map((e) => `${e.field}: ${e.message}`).join('; '));
    this.errors = errors;
  }
}

/** Business rules for a note's fields. Returns every problem, not just the first. */
export function validateFields(fields: NotePatch): FieldError[] {
  const errors: FieldError[] = [];
  if (fields.title !== undefined) {
    if (fields.title.trim().length === 0)
      errors.push({ field: 'title', message: 'must not be blank' });
    else if (fields.title.length > TITLE_MAX)
      errors.push({ field: 'title', message: `must be at most ${TITLE_MAX} characters` });
  }
  if (fields.body !== undefined && fields.body.length > BODY_MAX) {
    errors.push({ field: 'body', message: `must be at most ${BODY_MAX} characters` });
  }
  return errors;
}
