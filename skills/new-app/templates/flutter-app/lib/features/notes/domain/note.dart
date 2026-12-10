import 'package:flutter/foundation.dart';

/// A note, in the app's own shape. The API's wire format (snake_case JSON) is
/// mapped in data/.
@immutable
class Note {
  const Note({
    required this.id,
    required this.title,
    required this.body,
    required this.createdAt,
    required this.updatedAt,
  });

  final String id;
  final String title;
  final String body;
  final DateTime createdAt;
  final DateTime updatedAt;
}

/// One page of notes, newest first. [nextCursor] is null on the last page.
@immutable
class NotePage {
  const NotePage({required this.items, required this.nextCursor});
  final List<Note> items;
  final String? nextCursor;
}

/// What a person types to create a note.
@immutable
class NoteDraft {
  const NoteDraft({required this.title, this.body = ''});
  final String title;
  final String body;

  Map<String, Object?> toJson() => {'title': title, 'body': body};
}

// Mirrors the API's rules (api/openapi.yaml) for instant feedback; the server
// stays the authority (422).
const titleMax = 200;
const bodyMax = 10000;

/// Checks [draft] against the API's rules. Returns field name to message; empty
/// when valid.
Map<String, String> validateDraft(NoteDraft draft) => {
  if (draft.title.trim().isEmpty)
    'title': 'Give the note a title.'
  else if (draft.title.length > titleMax)
    'title': 'Keep the title to $titleMax characters or fewer.',
  if (draft.body.length > bodyMax)
    'body': 'Keep the note to $bodyMax characters or fewer.',
};
