import { createContext, type ReactNode, useContext } from 'react';

import type { NotesRepository } from '../data/notes-repository';

const NotesRepositoryContext = createContext<NotesRepository | null>(null);

/** Supplies the notes repository to the screens. The root layout passes the API one; tests pass a fake. */
export function NotesRepositoryProvider({
  repository,
  children,
}: {
  repository: NotesRepository;
  children: ReactNode;
}) {
  return <NotesRepositoryContext value={repository}>{children}</NotesRepositoryContext>;
}

export function useNotesRepository(): NotesRepository {
  const repository = useContext(NotesRepositoryContext);
  if (!repository) throw new Error('useNotesRepository needs a NotesRepositoryProvider above it.');
  return repository;
}
