import 'package:{{APP_SNAKE}}/core/api/api_client.dart';
import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/features/notes/data/notes_repository.dart';
import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';

/// The notes repository backed by the notes API (`/v1/notes`).
class NotesApi implements NotesRepository {
  NotesApi(this._client);
  final ApiClient _client;

  @override
  Future<NotePage> list({String? cursor, int limit = 20}) async {
    final json = await _client.getJson(
      '/v1/notes',
      query: {'limit': limit, 'cursor': ?cursor},
    );
    return _parse(() {
      final items = (json['items']! as List<Object?>).map(_note).toList();
      return NotePage(items: items, nextCursor: json['next_cursor'] as String?);
    });
  }

  @override
  Future<Note> create(NoteDraft draft) async {
    final json = await _client.postJson('/v1/notes', draft.toJson());
    return _parse(() => _note(json));
  }

  // Responses are untrusted input: a shape we don't expect becomes a clear
  // error, not a crash.
  static T _parse<T>(T Function() read) {
    try {
      return read();
    } on Object catch (_) {
      throw const ApiException(Problem.unexpectedResponse);
    }
  }

  static Note _note(Object? raw) {
    final json = raw! as Map<String, Object?>;
    return Note(
      id: json['id']! as String,
      title: json['title']! as String,
      body: json['body']! as String,
      createdAt: DateTime.parse(json['created_at']! as String),
      updatedAt: DateTime.parse(json['updated_at']! as String),
    );
  }
}
