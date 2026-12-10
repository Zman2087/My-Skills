import 'package:{{APP_SNAKE}}/features/notes/data/notes_repository.dart';
import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';

/// In-memory repository for tests. Pages of [pageSize], newest first.
class FakeNotesRepository implements NotesRepository {
  /// Starts with [seeded] notes titled "Note 1".."Note n" (the last is newest).
  FakeNotesRepository({this.pageSize = 20, int seeded = 0}) {
    for (var i = 1; i <= seeded; i++) {
      _add(NoteDraft(title: 'Note $i', body: 'Body $i'));
    }
  }

  final int pageSize;
  final List<Note> notes = [];

  /// Set to make the next call fail with this error.
  Exception? failWith;
  int _seq = 0;

  @override
  Future<NotePage> list({String? cursor, int limit = 20}) async {
    _throwIfFailing();
    final start = cursor == null ? 0 : int.parse(cursor);
    final end = (start + pageSize).clamp(0, notes.length);
    return NotePage(
      items: notes.sublist(start, end),
      nextCursor: end < notes.length ? '$end' : null,
    );
  }

  @override
  Future<Note> create(NoteDraft draft) async {
    _throwIfFailing();
    return _add(draft);
  }

  Note _add(NoteDraft draft) {
    _seq++;
    final at = DateTime.utc(2026, 1, 1, 0, 0, _seq);
    final note = Note(
      id: 'note-$_seq',
      title: draft.title,
      body: draft.body,
      createdAt: at,
      updatedAt: at,
    );
    notes.insert(0, note);
    return note;
  }

  void _throwIfFailing() {
    final failure = failWith;
    failWith = null;
    if (failure != null) throw failure;
  }
}
