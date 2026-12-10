import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, type AppStateStatus, Platform } from 'react-native';

import { ApiError } from './api/api-error';

const MAX_RETRIES = 3;

/**
 * Server-state cache for the whole app. Reads retry only when it can help (offline, 429, 5xx);
 * writes never retry automatically because a POST is not idempotent.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        gcTime: 24 * 60 * 60 * 1000,
        retry: (failureCount, error) =>
          failureCount < MAX_RETRIES && (!(error instanceof ApiError) || error.isRetryable),
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 15_000) * (0.5 + Math.random() / 2),
      },
      mutations: { retry: false },
    },
  });
}

/** Refetch stale queries when the app comes back to the foreground. Returns the unsubscribe function. */
export function syncFocusWithAppState(): () => void {
  if (Platform.OS === 'web') return () => undefined; // the browser's visibility events already do this
  const subscription = AppState.addEventListener('change', (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
  });
  return () => {
    subscription.remove();
  };
}
