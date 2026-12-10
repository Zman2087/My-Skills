import { render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

import type { NotesRepository } from '@/features/notes/data/notes-repository';
import { NotesRepositoryProvider } from '@/features/notes/ui/notes-repository-context';

/** Renders a screen with the app's providers, a fake repository and a cache that never retries. */
export async function renderWithProviders(ui: ReactElement, repository: NotesRepository) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false, gcTime: Infinity },
    },
  });
  const result = await render(
    <QueryClientProvider client={queryClient}>
      <NotesRepositoryProvider repository={repository}>{ui}</NotesRepositoryProvider>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}
