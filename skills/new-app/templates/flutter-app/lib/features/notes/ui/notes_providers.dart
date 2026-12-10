import 'package:{{APP_SNAKE}}/core/providers.dart';
import 'package:{{APP_SNAKE}}/features/notes/data/notes_api.dart';
import 'package:{{APP_SNAKE}}/features/notes/data/notes_repository.dart';
import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

/// The notes repository. Tests override it with a fake.
final notesRepositoryProvider = Provider<NotesRepository>(
  (ref) => NotesApi(ref.watch(apiClientProvider)),
);

/// The loaded pages of the notes list.
@immutable
class NotesListState {
  const NotesListState({
    required this.items,
    required this.nextCursor,
    this.isLoadingMore = false,
  });

  final List<Note> items;
  final String? nextCursor;
  final bool isLoadingMore;

  bool get hasMore => nextCursor != null;
}

/// The notes list, page by page (cursor pagination).
final notesListProvider =
    AsyncNotifierProvider<NotesListNotifier, NotesListState>(
      NotesListNotifier.new,
    );

class NotesListNotifier extends AsyncNotifier<NotesListState> {
  @override
  Future<NotesListState> build() async {
    final page = await ref.watch(notesRepositoryProvider).list();
    return NotesListState(items: page.items, nextCursor: page.nextCursor);
  }

  /// Appends the next page. Does nothing while a page is loading or on the last
  /// page. A failure keeps the loaded notes and can be retried by scrolling
  /// again.
  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || !current.hasMore || current.isLoadingMore) return;
    state = AsyncData(
      NotesListState(
        items: current.items,
        nextCursor: current.nextCursor,
        isLoadingMore: true,
      ),
    );
    try {
      final page = await ref
          .read(notesRepositoryProvider)
          .list(cursor: current.nextCursor);
      if (!ref.mounted) return;
      state = AsyncData(
        NotesListState(
          items: [...current.items, ...page.items],
          nextCursor: page.nextCursor,
        ),
      );
    } on Object {
      if (!ref.mounted) return;
      state = AsyncData(current);
    }
  }
}

/// Creates a note, then refreshes the list.
Future<Note> createNote(WidgetRef ref, NoteDraft draft) async {
  final note = await ref.read(notesRepositoryProvider).create(draft);
  ref.invalidate(notesListProvider);
  return note;
}
