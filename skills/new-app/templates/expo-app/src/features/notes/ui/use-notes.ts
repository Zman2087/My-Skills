import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import type { NoteDraft } from '../domain/note';
import { useNotesRepository } from './notes-repository-context';

/** Query keys for the notes feature, in one place so invalidation can't miss one. */
export const notesKeys = {
  all: ['notes'] as const,
  list: () => [...notesKeys.all, 'list'] as const,
};

/** The notes list, page by page (cursor pagination). */
export function useNotesList() {
  const repository = useNotesRepository();
  return useInfiniteQuery({
    queryKey: notesKeys.list(),
    queryFn: ({ pageParam }) => repository.list({ cursor: pageParam }),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
}

/** Creates a note, then refreshes the list. */
export function useCreateNote() {
  const repository = useNotesRepository();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (draft: NoteDraft) => repository.create(draft),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notesKeys.all }),
  });
}
