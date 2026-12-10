import { describe, expect, it } from 'vitest';
import { BODY_MAX, TITLE_MAX, hasErrors, validateNote } from './validation.ts';

describe('validateNote', () => {
  it.each([
    [{ title: 'ok', body: '' }, {}],
    [{ title: 'x'.repeat(TITLE_MAX), body: 'y'.repeat(BODY_MAX) }, {}],
    [{ title: '   ', body: '' }, { title: 'Give the note a title.' }],
    [
      { title: 'x'.repeat(TITLE_MAX + 1), body: '' },
      { title: 'Keep the title to 200 characters or fewer.' },
    ],
    [
      { title: 'ok', body: 'y'.repeat(BODY_MAX + 1) },
      { body: 'Keep the note to 10000 characters or fewer.' },
    ],
  ])('validates %#', (fields, expected) => {
    const errors = validateNote(fields);
    expect(errors).toEqual(expected);
    expect(hasErrors(errors)).toBe(Object.keys(expected).length > 0);
  });
});
