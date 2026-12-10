import { fireEvent, screen, userEvent } from '@testing-library/react-native';

import { ApiError } from '@/core/api/api-error';
import { renderWithProviders } from '@/test/render-with-providers';

import { FakeNotesRepository } from '../testing/fake-notes-repository';
import { NotesListScreen } from './NotesListScreen';

describe('NotesListScreen', () => {
  it('shows notes newest first', async () => {
    await renderWithProviders(
      <NotesListScreen onNewNote={jest.fn()} />,
      new FakeNotesRepository().seed(2),
    );
    expect(await screen.findByText('Note 2')).toBeOnTheScreen();
    expect(screen.getByText('Note 1')).toBeOnTheScreen();
  });

  it('shows an empty state', async () => {
    await renderWithProviders(<NotesListScreen onNewNote={jest.fn()} />, new FakeNotesRepository());
    expect(await screen.findByText(/No notes yet/)).toBeOnTheScreen();
  });

  it('loads the next page at the end of the list', async () => {
    const repository = new FakeNotesRepository(2).seed(3);
    await renderWithProviders(<NotesListScreen onNewNote={jest.fn()} />, repository);
    await screen.findByText('Note 3');
    expect(screen.queryByText('Note 1')).not.toBeOnTheScreen();

    await fireEvent(screen.getByTestId('notes-list'), 'onEndReached');

    expect(await screen.findByText('Note 1')).toBeOnTheScreen();
  });

  it('shows the error with a retry button that recovers', async () => {
    const repository = new FakeNotesRepository().seed(1);
    repository.failWith = new ApiError({
      type: 'about:blank',
      title: 'Network error',
      status: 0,
      detail: 'Could not reach the server.',
    });
    await renderWithProviders(<NotesListScreen onNewNote={jest.fn()} />, repository);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not reach the server/);
    await userEvent.setup().press(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByText('Note 1')).toBeOnTheScreen();
  });

  it('opens the new-note screen', async () => {
    const onNewNote = jest.fn();
    await renderWithProviders(<NotesListScreen onNewNote={onNewNote} />, new FakeNotesRepository());
    await userEvent.setup().press(await screen.findByRole('button', { name: 'New note' }));
    expect(onNewNote).toHaveBeenCalledTimes(1);
  });
});
