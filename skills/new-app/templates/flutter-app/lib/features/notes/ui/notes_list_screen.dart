import 'dart:async';

import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/core/theme.dart';
import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';
import 'package:{{APP_SNAKE}}/features/notes/ui/notes_providers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

/// Newest notes first, with pull to refresh and the next page loaded near the
/// end of the list.
class NotesListScreen extends ConsumerWidget {
  const NotesListScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notes = ref.watch(notesListProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Notes')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.go('/notes/new'),
        icon: const Icon(Icons.add),
        label: const Text('New note'),
      ),
      body: switch (notes) {
        AsyncData(:final value) => _NotesList(state: value),
        AsyncError(:final error) => _LoadError(error: error),
        _ => const Center(
          child: CircularProgressIndicator(semanticsLabel: 'Loading notes'),
        ),
      },
    );
  }
}

class _NotesList extends ConsumerWidget {
  const _NotesList({required this.state});
  final NotesListState state;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notifier = ref.read(notesListProvider.notifier);
    if (state.items.isEmpty) {
      return RefreshIndicator(
        onRefresh: () => ref.refresh(notesListProvider.future),
        child: ListView(
          children: const [
            Padding(
              padding: EdgeInsets.all(Spacing.lg),
              child: Text(
                'No notes yet. Your first one will show up here.',
                textAlign: TextAlign.center,
              ),
            ),
          ],
        ),
      );
    }
    return RefreshIndicator(
      onRefresh: () => ref.refresh(notesListProvider.future),
      child: NotificationListener<ScrollNotification>(
        onNotification: (n) {
          if (n.metrics.extentAfter < 400) unawaited(notifier.loadMore());
          return false;
        },
        // ListView.builder builds rows lazily, so long lists stay smooth.
        child: ListView.builder(
          padding: const EdgeInsets.only(
            bottom: 96,
          ), // room for the floating button
          itemCount: state.items.length + (state.isLoadingMore ? 1 : 0),
          itemBuilder: (context, index) => index < state.items.length
              ? _NoteTile(note: state.items[index])
              : const Padding(
                  padding: EdgeInsets.all(Spacing.md),
                  child: Center(child: CircularProgressIndicator()),
                ),
        ),
      ),
    );
  }
}

class _NoteTile extends StatelessWidget {
  const _NoteTile({required this.note});
  final Note note;

  @override
  Widget build(BuildContext context) {
    final date = DateFormat.yMMMd().format(note.createdAt.toLocal());
    return ListTile(
      title: Text(note.title, maxLines: 1, overflow: TextOverflow.ellipsis),
      subtitle: Text(
        note.body.isEmpty ? date : '${note.body}\n$date',
        maxLines: 3,
        overflow: TextOverflow.ellipsis,
      ),
      isThreeLine: note.body.isNotEmpty,
    );
  }
}

class _LoadError extends ConsumerWidget {
  const _LoadError({required this.error});
  final Object error;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = error is ApiException
        ? (error as ApiException).message
        : 'Something went wrong.';
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(Spacing.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Semantics(
              liveRegion: true,
              child: Text(
                "Couldn't load your notes. $detail",
                textAlign: TextAlign.center,
              ),
            ),
            const SizedBox(height: Spacing.md),
            FilledButton(
              onPressed: () => ref.invalidate(notesListProvider),
              child: const Text('Try again'),
            ),
          ],
        ),
      ),
    );
  }
}
