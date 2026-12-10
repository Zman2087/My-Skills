import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { createHttpClient } from '@/core/api/http-client';
import { createTokenStore } from '@/core/auth/token-store';
import { loadConfig } from '@/core/config';
import { createQueryClient, syncFocusWithAppState } from '@/core/query-client';
import { usePalette } from '@/core/theme';
import { createNotesApi } from '@/features/notes/data/notes-api';
import { NotesRepositoryProvider } from '@/features/notes/ui/notes-repository-context';

// Wiring only: config, the HTTP client, repositories and the query cache are built once here.
const config = loadConfig();
const tokenStore = createTokenStore();
const http = createHttpClient({ baseUrl: config.apiUrl, getToken: () => tokenStore.get() });
const notesRepository = createNotesApi(http);

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const palette = usePalette();
  useEffect(syncFocusWithAppState, []);

  return (
    <QueryClientProvider client={queryClient}>
      <NotesRepositoryProvider repository={notesRepository}>
        <StatusBar style="auto" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: palette.background },
            headerTintColor: palette.text,
            contentStyle: { backgroundColor: palette.background },
          }}
        >
          <Stack.Screen name="index" options={{ title: 'Notes' }} />
          <Stack.Screen name="notes/new" options={{ title: 'New note' }} />
        </Stack>
      </NotesRepositoryProvider>
    </QueryClientProvider>
  );
}
