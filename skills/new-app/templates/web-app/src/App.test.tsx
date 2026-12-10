import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';
import { ApiError, type NotesApi } from './api/client.ts';
import type { Note, NoteFields } from './api/types.ts';

function makeNote(n: number, overrides: Partial<Note> = {}): Note {
  return {
    id: `id-${n}`,
    title: `Note ${n}`,
    body: `Body ${n}`,
    created_at: '2026-01-01T10:00:00.000Z',
    updated_at: '2026-01-01T10:00:00.000Z',
    ...overrides,
  };
}

function fakeApi(overrides: Partial<NotesApi> = {}): NotesApi {
  return {
    list: vi.fn(() => Promise.resolve({ items: [makeNote(2), makeNote(1)], next_cursor: null })),
    create: vi.fn((f: NoteFields) => Promise.resolve(makeNote(3, f))),
    update: vi.fn((id: string, f: Partial<NoteFields>) =>
      Promise.resolve(
        makeNote(1, {
          id,
          title: f.title ?? '',
          body: f.body ?? '',
          updated_at: '2026-01-02T00:00:00.000Z',
        }),
      ),
    ),
    remove: vi.fn(() => Promise.resolve()),
    ...overrides,
  };
}

const problem422 = new ApiError({
  type: 'https://example.com/problems/validation-error',
  title: 'Unprocessable Entity',
  status: 422,
  detail: 'The request contains invalid fields.',
  errors: [{ field: 'title', message: 'must not be blank' }],
});

describe('App', () => {
  it('loads and lists notes', async () => {
    render(<App api={fakeApi()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading notes');
    expect(await screen.findByRole('heading', { name: 'Note 2' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    render(
      <App api={fakeApi({ list: () => Promise.resolve({ items: [], next_cursor: null }) })} />,
    );
    expect(await screen.findByText(/No notes yet/)).toBeInTheDocument();
  });

  it('shows a load error and retries', async () => {
    const list = vi
      .fn<NotesApi['list']>()
      .mockRejectedValueOnce(
        new ApiError({
          type: 'about:blank',
          title: 'Network error',
          status: 0,
          detail: 'Could not reach the server.',
        }),
      )
      .mockResolvedValueOnce({ items: [makeNote(1)], next_cursor: null });
    render(<App api={fakeApi({ list })} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach the server.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Note 1' })).toBeInTheDocument();
  });

  it('loads more with the cursor', async () => {
    const list = vi
      .fn<NotesApi['list']>()
      .mockResolvedValueOnce({ items: [makeNote(3)], next_cursor: 'c1' })
      .mockResolvedValueOnce({ items: [makeNote(2)], next_cursor: null });
    render(<App api={fakeApi({ list })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('heading', { name: 'Note 2' })).toBeInTheDocument();
    expect(list).toHaveBeenLastCalledWith({ limit: 20, cursor: 'c1' });
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('shows an error when loading more fails', async () => {
    const list = vi
      .fn<NotesApi['list']>()
      .mockResolvedValueOnce({ items: [makeNote(3)], next_cursor: 'c1' })
      .mockRejectedValueOnce(new Error('boom'));
    render(<App api={fakeApi({ list })} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
  });

  it('validates on the client before calling the API', async () => {
    const api = fakeApi();
    render(<App api={api} />);
    const composer = within(screen.getByRole('region', { name: 'New note' }));
    await userEvent.click(composer.getByRole('button', { name: 'Add note' }));
    const title = composer.getByLabelText('Title');
    expect(title).toHaveAttribute('aria-invalid', 'true');
    expect(title).toHaveAccessibleDescription(/Give the note a title/);
    expect(title).toHaveFocus();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('creates a note, prepends it and clears the form', async () => {
    const api = fakeApi();
    render(<App api={api} />);
    await screen.findByRole('heading', { name: 'Note 2' });
    const composer = within(screen.getByRole('region', { name: 'New note' }));
    await userEvent.type(composer.getByLabelText('Title'), 'Groceries');
    await userEvent.type(composer.getByLabelText(/Note/), 'Milk');
    await userEvent.click(composer.getByRole('button', { name: 'Add note' }));
    expect(api.create).toHaveBeenCalledWith({ title: 'Groceries', body: 'Milk' });
    const headings = await screen.findAllByRole('heading', { level: 3 });
    expect(headings[0]).toHaveTextContent('Groceries');
    expect(composer.getByLabelText('Title')).toHaveValue('');
  });

  it('shows server field errors from a 422', async () => {
    render(<App api={fakeApi({ create: () => Promise.reject(problem422) })} />);
    const composer = within(screen.getByRole('region', { name: 'New note' }));
    await userEvent.type(composer.getByLabelText('Title'), 'x');
    await userEvent.click(composer.getByRole('button', { name: 'Add note' }));
    expect(await composer.findByText('must not be blank')).toBeInTheDocument();
  });

  it('shows a form-level error for other failures', async () => {
    const conflict = new ApiError({
      type: 'about:blank',
      title: 'Conflict',
      status: 409,
      detail: 'Try again later.',
    });
    const noFields = new ApiError({
      type: 'about:blank',
      title: 'Unprocessable Entity',
      status: 422,
      detail: 'Bad cursor.',
    });
    const create = vi
      .fn<NotesApi['create']>()
      .mockRejectedValueOnce(conflict)
      .mockRejectedValueOnce(noFields)
      .mockRejectedValueOnce(new Error('x'));
    render(<App api={fakeApi({ create })} />);
    const composer = within(screen.getByRole('region', { name: 'New note' }));
    await userEvent.type(composer.getByLabelText('Title'), 'x');
    const submit = composer.getByRole('button', { name: 'Add note' });
    await userEvent.click(submit);
    expect(await composer.findByRole('alert')).toHaveTextContent('Try again later.');
    await userEvent.click(submit);
    expect(await composer.findByRole('alert')).toHaveTextContent('Bad cursor.');
    await userEvent.click(submit);
    expect(await composer.findByRole('alert')).toHaveTextContent('Something went wrong.');
  });

  it('edits a note with the keyboard and returns focus', async () => {
    const api = fakeApi();
    render(<App api={api} />);
    const item = (await screen.findByRole('heading', { name: 'Note 1' })).closest('li');
    if (!item) throw new Error('no list item');
    await userEvent.click(within(item).getByRole('button', { name: 'Edit' }));
    const title = within(item).getByLabelText('Title');
    expect(title).toHaveFocus();
    await userEvent.clear(title);
    await userEvent.type(title, 'Renamed{Enter}');
    expect(api.update).toHaveBeenCalledWith('id-1', { title: 'Renamed', body: 'Body 1' });
    expect(await screen.findByRole('heading', { name: 'Renamed' })).toBeInTheDocument();
    expect(screen.getByText(/edited/)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: 'Edit' })[1]).toHaveFocus();
    });
  });

  it('cancels an edit', async () => {
    const api = fakeApi();
    render(<App api={api} />);
    const item = (await screen.findByRole('heading', { name: 'Note 1' })).closest('li');
    if (!item) throw new Error('no list item');
    await userEvent.click(within(item).getByRole('button', { name: 'Edit' }));
    await userEvent.click(within(item).getByRole('button', { name: 'Cancel' }));
    expect(api.update).not.toHaveBeenCalled();
    expect(screen.getByRole('heading', { name: 'Note 1' })).toBeInTheDocument();
  });

  it('deletes after confirmation, and can keep the note', async () => {
    const api = fakeApi();
    render(<App api={api} />);
    const item = (await screen.findByRole('heading', { name: 'Note 2' })).closest('li');
    if (!item) throw new Error('no list item');
    await userEvent.click(within(item).getByRole('button', { name: 'Delete' }));
    expect(within(item).getByRole('button', { name: 'Keep it' })).toHaveFocus();
    await userEvent.click(within(item).getByRole('button', { name: 'Keep it' }));
    expect(api.remove).not.toHaveBeenCalled();
    await userEvent.click(within(item).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(item).getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Note 2' })).not.toBeInTheDocument();
    });
    expect(api.remove).toHaveBeenCalledWith('id-2');
  });

  it('shows an error when delete fails', async () => {
    const remove = vi
      .fn<NotesApi['remove']>()
      .mockRejectedValueOnce(
        new ApiError({
          type: 'about:blank',
          title: 'Not Found',
          status: 404,
          detail: 'The note does not exist.',
        }),
      )
      .mockRejectedValueOnce(new Error('x'));
    render(<App api={fakeApi({ remove })} />);
    const item = (await screen.findByRole('heading', { name: 'Note 2' })).closest('li');
    if (!item) throw new Error('no list item');
    await userEvent.click(within(item).getByRole('button', { name: 'Delete' }));
    await userEvent.click(within(item).getByRole('button', { name: 'Delete' }));
    expect(await within(item).findByRole('alert')).toHaveTextContent('The note does not exist.');
    await userEvent.click(within(item).getByRole('button', { name: 'Delete' }));
    expect(await within(item).findByRole('alert')).toHaveTextContent('Could not delete the note.');
  });
});
