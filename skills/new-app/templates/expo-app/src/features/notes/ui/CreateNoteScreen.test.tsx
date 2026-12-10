import { screen, userEvent } from '@testing-library/react-native';

import { ApiError } from '@/core/api/api-error';
import { renderWithProviders } from '@/test/render-with-providers';

import { FakeNotesRepository } from '../testing/fake-notes-repository';
import { CreateNoteScreen } from './CreateNoteScreen';

describe('CreateNoteScreen', () => {
  it('saves a valid note and reports back', async () => {
    const repository = new FakeNotesRepository();
    const onSaved = jest.fn();
    const user = userEvent.setup();
    await renderWithProviders(<CreateNoteScreen onSaved={onSaved} />, repository);

    await user.type(screen.getByLabelText('Title'), 'Groceries');
    await user.type(screen.getByLabelText('Note'), 'Milk');
    await user.press(screen.getByRole('button', { name: 'Save note' }));

    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(repository.notes[0]).toMatchObject({ title: 'Groceries', body: 'Milk' });
  });

  it('checks the title before calling the API', async () => {
    const repository = new FakeNotesRepository();
    const create = jest.spyOn(repository, 'create');
    await renderWithProviders(<CreateNoteScreen onSaved={jest.fn()} />, repository);

    await userEvent.setup().press(screen.getByRole('button', { name: 'Save note' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Give the note a title.');
    expect(create).not.toHaveBeenCalled();
  });

  it("shows the server's 422 field errors", async () => {
    const repository = new FakeNotesRepository();
    repository.failWith = new ApiError({
      type: 'https://example.com/problems/validation-error',
      title: 'Validation failed',
      status: 422,
      errors: [{ field: 'title', message: 'title is already taken' }],
    });
    const user = userEvent.setup();
    await renderWithProviders(<CreateNoteScreen onSaved={jest.fn()} />, repository);

    await user.type(screen.getByLabelText('Title'), 'Groceries');
    await user.press(screen.getByRole('button', { name: 'Save note' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('title is already taken');
  });

  it('shows other failures as a form message', async () => {
    const repository = new FakeNotesRepository();
    repository.failWith = new ApiError({ type: 'about:blank', title: 'Server error', status: 500 });
    const user = userEvent.setup();
    await renderWithProviders(<CreateNoteScreen onSaved={jest.fn()} />, repository);

    await user.type(screen.getByLabelText('Title'), 'Groceries');
    await user.press(screen.getByRole('button', { name: 'Save note' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Server error');
  });
});
