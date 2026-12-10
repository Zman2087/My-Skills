import { z } from 'zod';
import { BODY_MAX, LIMIT_DEFAULT, LIMIT_MAX, TITLE_MAX, ValidationError } from '../notes/domain.ts';
import type { Note } from '../notes/domain.ts';

// Edge validation: types, lengths and unknown fields. Business rules live in the service.
const stringError = {
  error: (issue: { input: unknown }) =>
    issue.input === undefined ? 'is required' : 'must be a string',
};
const title = z
  .string(stringError)
  .min(1, 'is required')
  .max(TITLE_MAX, `must be at most ${TITLE_MAX} characters`);
const body = z.string(stringError).max(BODY_MAX, `must be at most ${BODY_MAX} characters`);

export const createNoteBody = z.strictObject({ title, body: body.optional() });
export const patchNoteBody = z.strictObject({ title: title.optional(), body: body.optional() });
export const listQuery = z.object({
  limit: z.coerce
    .number({ error: 'must be an integer' })
    .int('must be an integer')
    .min(1, `must be between 1 and ${LIMIT_MAX}`)
    .max(LIMIT_MAX, `must be between 1 and ${LIMIT_MAX}`)
    .default(LIMIT_DEFAULT),
  cursor: z.string().max(512, 'is not a valid cursor').optional(),
});
export const idParam = z.object({ id: z.uuid() });

/** Parses input with a zod schema; failures become a ValidationError (422 problem+json). */
export function parseInput<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input ?? {});
  if (result.success) return result.data;
  throw new ValidationError(
    result.error.issues.map((issue) => ({
      field:
        issue.code === 'unrecognized_keys'
          ? issue.keys.join(',')
          : issue.path.length > 0
            ? issue.path.join('.')
            : '(body)',
      message: issue.code === 'unrecognized_keys' ? 'is not an allowed field' : issue.message,
    })),
  );
}

export interface NoteDto {
  id: string;
  title: string;
  body: string;
  created_at: string;
  updated_at: string;
}

export function toDto(n: Note): NoteDto {
  return {
    id: n.id,
    title: n.title,
    body: n.body,
    created_at: n.createdAt.toISOString(),
    updated_at: n.updatedAt.toISOString(),
  };
}
