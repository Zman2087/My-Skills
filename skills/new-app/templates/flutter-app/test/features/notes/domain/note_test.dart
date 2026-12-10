import 'package:{{APP_SNAKE}}/features/notes/domain/note.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('validateDraft', () {
    test('accepts a titled note', () {
      expect(validateDraft(const NoteDraft(title: 'Groceries')), isEmpty);
    });

    test('requires a non-blank title', () {
      expect(validateDraft(const NoteDraft(title: '   ')), {
        'title': 'Give the note a title.',
      });
    });

    test('limits title and body length', () {
      final errors = validateDraft(
        NoteDraft(title: 'x' * (titleMax + 1), body: 'y' * (bodyMax + 1)),
      );
      expect(errors['title'], contains('200'));
      expect(errors['body'], contains('10000'));
    });
  });
}
