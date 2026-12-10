import 'package:{{APP_SNAKE}}/app.dart';
import 'package:{{APP_SNAKE}}/core/api/api_error.dart';
import 'package:{{APP_SNAKE}}/features/notes/ui/notes_providers.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import '../fake_notes_repository.dart';

/// Pumps the whole app (real router and screens) on top of a fake repository.
/// No retries in tests.
Future<void> pumpApp(
  WidgetTester tester,
  FakeNotesRepository repository,
) async {
  await tester.pumpWidget(
    ProviderScope(
      overrides: [notesRepositoryProvider.overrideWithValue(repository)],
      retry: (_, _) => null,
      child: const App(),
    ),
  );
  await tester.pumpAndSettle();
}

void main() {
  group('notes list', () {
    testWidgets('shows notes newest first', (tester) async {
      await pumpApp(tester, FakeNotesRepository(seeded: 2));
      expect(find.text('Note 2'), findsOneWidget);
      expect(
        tester.getTopLeft(find.text('Note 2')).dy,
        lessThan(tester.getTopLeft(find.text('Note 1')).dy),
      );
    });

    testWidgets('shows an empty state', (tester) async {
      await pumpApp(tester, FakeNotesRepository());
      expect(find.textContaining('No notes yet'), findsOneWidget);
    });

    testWidgets('loads the next page near the end of the list', (tester) async {
      await pumpApp(tester, FakeNotesRepository(pageSize: 15, seeded: 20));
      expect(find.text('Note 1'), findsNothing);

      await tester.scrollUntilVisible(find.text('Note 1'), 300);

      expect(find.text('Note 1'), findsOneWidget);
    });

    testWidgets('shows the error and recovers with Try again', (tester) async {
      final repository = FakeNotesRepository(seeded: 1)
        ..failWith = const ApiException(
          Problem(
            title: 'Network error',
            status: 0,
            detail: 'Could not reach the server.',
          ),
        );
      await pumpApp(tester, repository);
      expect(
        find.textContaining('Could not reach the server.'),
        findsOneWidget,
      );

      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();

      expect(find.text('Note 1'), findsOneWidget);
    });

    testWidgets('meets tap target and labelling guidelines', (tester) async {
      final handle = tester.ensureSemantics();
      await pumpApp(tester, FakeNotesRepository(seeded: 3));
      await expectLater(tester, meetsGuideline(androidTapTargetGuideline));
      await expectLater(tester, meetsGuideline(iOSTapTargetGuideline));
      await expectLater(tester, meetsGuideline(labeledTapTargetGuideline));
      await expectLater(tester, meetsGuideline(textContrastGuideline));
      handle.dispose();
    });
  });

  group('new note', () {
    Future<void> openForm(
      WidgetTester tester,
      FakeNotesRepository repository,
    ) async {
      await pumpApp(tester, repository);
      await tester.tap(find.text('New note'));
      await tester.pumpAndSettle();
    }

    Finder field(String label) => find.widgetWithText(TextField, label);

    testWidgets('saves a valid note and returns to the list', (tester) async {
      final repository = FakeNotesRepository();
      await openForm(tester, repository);

      await tester.enterText(field('Title'), 'Groceries');
      await tester.enterText(field('Note'), 'Milk');
      await tester.tap(find.text('Save note'));
      await tester.pumpAndSettle();

      expect(repository.notes.single.title, 'Groceries');
      expect(find.text('Notes'), findsOneWidget); // back on the list
      expect(find.text('Groceries'), findsOneWidget);
    });

    testWidgets('checks the title before calling the API', (tester) async {
      final repository = FakeNotesRepository();
      await openForm(tester, repository);

      await tester.tap(find.text('Save note'));
      await tester.pumpAndSettle();

      expect(find.text('Give the note a title.'), findsOneWidget);
      expect(repository.notes, isEmpty);
    });

    testWidgets("shows the server's 422 field errors", (tester) async {
      final repository = FakeNotesRepository();
      await openForm(tester, repository);
      repository.failWith = const ApiException(
        Problem(
          title: 'Validation failed',
          status: 422,
          errors: [
            FieldError(field: 'title', message: 'title is already taken'),
          ],
        ),
      );

      await tester.enterText(field('Title'), 'Groceries');
      await tester.tap(find.text('Save note'));
      await tester.pumpAndSettle();

      expect(find.text('title is already taken'), findsOneWidget);
    });

    testWidgets('shows other failures as a form message', (tester) async {
      final repository = FakeNotesRepository();
      await openForm(tester, repository);
      repository.failWith = const ApiException(
        Problem(title: 'Server error', status: 500),
      );

      await tester.enterText(field('Title'), 'Groceries');
      await tester.tap(find.text('Save note'));
      await tester.pumpAndSettle();

      expect(find.text('Server error'), findsOneWidget);
    });
  });
}
