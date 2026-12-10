import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';

/// What the notes screens need from storage. The UI depends on this, never on
/// HTTP.
abstract interface class NotesRepository {
  /// Newest first. Pass the previous page's `nextCursor` as [cursor] to
  /// continue.
  Future<NotePage> list({String? cursor, int limit = 20});

  Future<Note> create(NoteDraft draft);
}
