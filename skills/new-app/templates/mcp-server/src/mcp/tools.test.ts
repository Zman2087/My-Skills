import { beforeEach, describe, expect, it } from 'vitest';
import { createLogger } from '../logger.ts';
import { NotesApiError, type NotesApi } from '../notes/domain.ts';
import { MemoryNotesApi } from '../notes/testing/memory-notes-api.ts';
import {
  createNote,
  deleteNote,
  getNote,
  guard,
  listNotes,
  PREVIEW_CHARS,
  TEXT_BODY_CHARS,
  updateNote,
} from './tools.ts';

const MISSING = '0190f3a0-0000-7000-8000-00000000dead';
const lines: string[] = [];
const logger = createLogger('debug', { write: (l: string) => lines.push(l) });
const text = (r: { content: unknown }) => (r.content as { text: string }[])[0]?.text ?? '';

let api: MemoryNotesApi;
beforeEach(() => {
  api = new MemoryNotesApi();
  lines.length = 0;
});

describe('tool handlers', () => {
  it('create_note returns the note as structured content and a short text', async () => {
    const r = await createNote(api, { title: 'Shopping', body: 'milk' });
    expect(r.isError).toBeUndefined();
    expect(r.structuredContent).toMatchObject({
      title: 'Shopping',
      body: 'milk',
      body_truncated: false,
    });
    expect(text(r)).toMatch(/^Created note .+: Shopping\nmilk$/);
  });

  it('get_note returns the full body but shortens the text block', async () => {
    const long = 'a'.repeat(TEXT_BODY_CHARS + 10);
    const note = await api.create({ title: 'Long', body: long });
    const r = await getNote(api, { id: note.id });
    expect(r.structuredContent).toMatchObject({ body: long, body_truncated: false });
    expect(text(r)).toContain('[body shortened here');
    expect(text(r).length).toBeLessThan(TEXT_BODY_CHARS + 200);
  });

  it('get_note says when the body is empty', async () => {
    const note = await api.create({ title: 'Empty' });
    expect(text(await getNote(api, { id: note.id }))).toContain('(empty body)');
  });

  it('list_notes pages newest first with previews and a cursor', async () => {
    for (const t of ['one', 'two', 'three']) await api.create({ title: t, body: 'b'.repeat(500) });
    const first = await listNotes(api, { limit: 2 });
    const page = first.structuredContent as {
      items: { title: string; body_preview: string; body_truncated: boolean }[];
      next_cursor: string | null;
    };
    expect(page.items.map((n) => n.title)).toEqual(['three', 'two']);
    expect(page.items[0]?.body_preview).toHaveLength(PREVIEW_CHARS);
    expect(page.items[0]?.body_truncated).toBe(true);
    expect(text(first)).toContain(`cursor "${page.next_cursor ?? ''}"`);

    const second = await listNotes(api, { cursor: page.next_cursor ?? '' });
    expect(second.structuredContent).toMatchObject({
      items: [{ title: 'one' }],
      next_cursor: null,
    });
    expect(text(second)).toContain('No more notes.');
  });

  it('list_notes says when there are no notes', async () => {
    expect(text(await listNotes(api, {}))).toBe('No notes found.\nNo more notes.');
  });

  it('update_note changes only the passed fields, and needs at least one', async () => {
    const note = await api.create({ title: 'Old', body: 'keep' });
    const r = await updateNote(api, { id: note.id, title: 'New' });
    expect(r.structuredContent).toMatchObject({ title: 'New', body: 'keep' });
    const empty = await updateNote(api, { id: note.id });
    expect(empty.isError).toBe(true);
    expect(text(empty)).toContain('Nothing to update');
  });

  it('delete_note deletes', async () => {
    const note = await api.create({ title: 'Bye' });
    expect((await deleteNote(api, { id: note.id })).structuredContent).toEqual({
      id: note.id,
      deleted: true,
    });
    expect(api.notes.size).toBe(0);
  });
});

describe('guard: errors become isError tool results', () => {
  it('not found tells the model how to recover', async () => {
    const r = await guard(logger, 'get_note', () => getNote(api, { id: MISSING }));
    expect(r.isError).toBe(true);
    expect(text(r)).toBe(`No note has id ${MISSING}. Call list_notes to find valid ids.`);
  });

  it('validation errors list the fields', async () => {
    const r = await guard(logger, 'create_note', () => createNote(api, { title: '   ' }));
    expect(r.isError).toBe(true);
    expect(text(r)).toContain('title: must not be blank');
  });

  it.each([
    ['auth', /NOTES_API_TOKEN/],
    ['timeout', /timed out/],
    ['unavailable', /unavailable/],
    ['unexpected', /unexpected/],
  ] as const)('API failure %s gets a clear message and a warn log', async (kind, message) => {
    const failing = { get: () => Promise.reject(new NotesApiError(kind, 'x', 500)) };
    const r = await guard(logger, 'get_note', () =>
      getNote(failing as unknown as NotesApi, { id: MISSING }),
    );
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(message);
    expect(lines.join('')).toContain(`"kind":"${kind}"`);
  });

  it('unexpected errors are logged and hidden from the model', async () => {
    const r = await guard(logger, 'list_notes', () =>
      Promise.reject(new Error('db password=hunter2')),
    );
    expect(r.isError).toBe(true);
    expect(text(r)).not.toContain('hunter2');
    expect(lines.join('')).toContain('"level":"error"');
  });
});
