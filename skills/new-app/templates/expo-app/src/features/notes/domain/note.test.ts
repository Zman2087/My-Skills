import { BODY_MAX, hasErrors, TITLE_MAX, validateDraft } from './note';

describe('validateDraft', () => {
  it.each([
    [{ title: 'Groceries', body: '' }, {}],
    [{ title: '   ', body: '' }, { title: 'Give the note a title.' }],
    [
      { title: 'x'.repeat(TITLE_MAX + 1), body: '' },
      { title: expect.stringMatching(/200/) as string },
    ],
    [
      { title: 'ok', body: 'x'.repeat(BODY_MAX + 1) },
      { body: expect.stringMatching(/10000/) as string },
    ],
  ])('%#', (draft, expected) => {
    expect(validateDraft(draft)).toEqual(expected);
  });

  it('hasErrors', () => {
    expect(hasErrors({})).toBe(false);
    expect(hasErrors({ title: 'x' })).toBe(true);
  });
});
