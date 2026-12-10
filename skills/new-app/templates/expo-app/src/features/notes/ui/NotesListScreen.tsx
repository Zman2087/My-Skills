import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ApiError } from '@/core/api/api-error';
import { fontSize, spacing, usePalette } from '@/core/theme';
import { Button } from '@/core/ui/Button';

import type { Note } from '../domain/note';
import { NoteRow } from './NoteRow';
import { useNotesList } from './use-notes';

const keyExtractor = (note: Note) => note.id;

/** Newest notes first, with pull to refresh and the next page loaded near the end of the list. */
export function NotesListScreen({ onNewNote }: { onNewNote: () => void }) {
  const palette = usePalette();
  const notes = useNotesList();
  const items = notes.data?.pages.flatMap((page) => page.items) ?? [];
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = notes;

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const renderItem = useCallback(
    ({ item }: { item: Note }) => <NoteRow note={item} palette={palette} />,
    [palette],
  );

  if (notes.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <ActivityIndicator accessibilityLabel="Loading notes" color={palette.primary} />
      </View>
    );
  }

  if (notes.isError && items.length === 0) {
    const detail = notes.error instanceof ApiError ? notes.error.message : 'Something went wrong.';
    return (
      <View style={[styles.center, { backgroundColor: palette.background }]}>
        <Text accessibilityRole="alert" style={[styles.message, { color: palette.text }]}>
          {`Couldn't load your notes. ${detail}`}
        </Text>
        <Button label="Try again" palette={palette} onPress={() => void notes.refetch()} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <FlatList
        testID="notes-list"
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={notes.isRefetching && !isFetchingNextPage}
            onRefresh={() => void notes.refetch()}
          />
        }
        ListEmptyComponent={
          <Text style={[styles.message, { color: palette.textMuted }]}>
            No notes yet. Your first one will show up here.
          </Text>
        }
        ListFooterComponent={
          isFetchingNextPage ? <ActivityIndicator color={palette.primary} /> : undefined
        }
      />
      <View style={[styles.footer, { borderTopColor: palette.border }]}>
        <Button label="New note" palette={palette} onPress={onNewNote} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  message: { fontSize: fontSize.body, textAlign: 'center', padding: spacing.lg },
  footer: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
